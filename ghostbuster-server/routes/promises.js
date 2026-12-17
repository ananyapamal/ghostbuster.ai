/**
 * Promises made & received: commitments extracted with Claude from outreach log notes
 * (last 90 days) and contact notes. Refresh is incremental: each source (log or contact note)
 * is remembered with a hash of its text and only re-read when new or changed.
 */
const crypto = require("node:crypto")

const MODEL = () => process.env.CONTACT_CLASSIFIER_MODEL || "claude-haiku-5-5"
const WINDOW_DAYS = 90
const BATCH = 25

const SYSTEM = `You read a student's private networking notes and extract commitments.
"made": things the student said they would do (for example "I'll send my resume", "will follow up next week").
"received": things the other person offered or promised to do for the student (for example "she'll refer me", "he'll intro me to X").
Rules: only extract commitments clearly stated in the note; never invent. Write each as a short phrase (under 12 words) grounded in the note, starting with a verb, for example "Send resume to Priya" or "Refer me to the design team". Set dueHint only if a time is stated in the note (for example "next week", "by Friday"), otherwise an empty string. Use the source index of the note it came from. Never use em dashes. Return an empty list when there are none.`

const SCHEMA = {
  type: "object",
  properties: {
    promises: {
      type: "array",
      items: {
        type: "object",
        properties: {
          source: { type: "integer" },
          direction: { type: "string", enum: ["made", "received"] },
          text: { type: "string" },
          dueHint: { type: "string" },
        },
        required: ["source", "direction", "text", "dueHint"],
        additionalProperties: false,
      },
    },
  },
  required: ["promises"],
  additionalProperties: false,
}

const hash = (s) => crypto.createHash("sha256").update(String(s)).digest("hex").slice(0, 16)
const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9 ]+/g, "").replace(/\s+/g, " ").trim()
const clean = (s) => String(s || "").replace(/\s*[—–]\s*/g, ", ").trim()
const dedupeKey = (p) => `${p.direction}|${p.contactId ?? ""}|${norm(p.text)}`

/** Persistence: Mongo collections promises + promiseSources, or in-memory Maps. */
function makeRepo(ctx) {
  const mem = { promises: new Map(), sources: new Map() }
  const memList = (m, uid) => m.get(uid) || m.set(uid, []).get(uid)
  const mongo = () => (ctx.useMongo() ? ctx.getDb() : null)
  return {
    async list(uid) {
      const db = mongo()
      if (db) return (await db.collection("promises").find({ userId: uid }).project({ _id: 0, userId: 0 }).toArray())
      return memList(mem.promises, uid).map((p) => ({ ...p }))
    },
    async insert(uid, docs) {
      if (!docs.length) return
      const db = mongo()
      if (db) await db.collection("promises").insertMany(docs.map((d) => ({ ...d, userId: uid })))
      else memList(mem.promises, uid).push(...docs.map((d) => ({ ...d })))
    },
    async removeOpenFromSource(uid, sourceKey) {
      const db = mongo()
      if (db) return db.collection("promises").deleteMany({ userId: uid, sourceKey, done: false })
      mem.promises.set(uid, memList(mem.promises, uid).filter((p) => !(p.sourceKey === sourceKey && !p.done)))
    },
    async setDone(uid, id, done) {
      const db = mongo()
      if (db) {
        const r = await db.collection("promises").findOneAndUpdate(
          { userId: uid, id },
          { $set: { done } },
          { returnDocument: "after", projection: { _id: 0, userId: 0 } }
        )
        return r && (r.value !== undefined ? r.value : r)
      }
      const p = memList(mem.promises, uid).find((x) => x.id === id)
      if (!p) return null
      p.done = done
      return { ...p }
    },
    async getState(uid) {
      const db = mongo()
      if (db) {
        const doc = await db.collection("promiseSources").findOne({ userId: uid })
        return { sources: doc?.sources || {}, refreshedAt: doc?.refreshedAt || null }
      }
      return mem.sources.get(uid) || { sources: {}, refreshedAt: null }
    },
    async setState(uid, state) {
      const db = mongo()
      if (db) await db.collection("promiseSources").updateOne({ userId: uid }, { $set: state }, { upsert: true })
      else mem.sources.set(uid, state)
    },
  }
}

const publicView = ({ sourceKey, userId, _id, ...p }) => p

/** Collect sources (logs from the last 90 days + contact notes) with stable keys. */
function collectSources(logs, contacts, now = Date.now()) {
  const byId = new Map(contacts.map((c) => [c.id, c]))
  const cutoff = now - WINDOW_DAYS * 864e5
  const out = []
  for (const l of logs) {
    const note = String(l.note || "").trim()
    const t = new Date(l.contactedAt).getTime()
    if (!note || (Number.isFinite(t) && t < cutoff)) continue
    const c = byId.get(l.contactId)
    out.push({ key: `log:${l.id}`, logId: l.id, contactId: l.contactId, contactName: c?.name || "", date: l.contactedAt, channel: l.channel || "", text: note })
  }
  for (const c of contacts) {
    const note = String(c.notes || "").trim()
    if (!note) continue
    out.push({ key: `contact:${c.id}`, logId: null, contactId: c.id, contactName: c.name || "", date: "", channel: "contact notes", text: note })
  }
  return out
}

async function extract(anthropic, sources) {
  const found = []
  for (let i = 0; i < sources.length; i += BATCH) {
    const batch = sources.slice(i, i + BATCH)
    const body = batch
      .map((s, n) => `<note source="${n + 1}" contact="${s.contactName}" type="${s.channel}"${s.date ? ` date="${s.date}"` : ""}>\n${s.text.slice(0, 3000)}\n</note>`)
      .join("\n\n")
    const message = await anthropic.messages.create(
      {
        model: MODEL(),
        max_tokens: 4000,
        system: SYSTEM,
        output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
        messages: [{ role: "user", content: `Extract commitments from these notes.\n\n${body}` }],
      },
      { timeout: 120_000 }
    )
    if (message.stop_reason === "refusal") continue
    const text = (message.content || []).filter((b) => b.type === "text").map((b) => b.text).join("")
    let parsed
    try {
      parsed = JSON.parse(text)
    } catch {
      continue
    }
    for (const p of parsed.promises || []) {
      const src = batch[p.source - 1]
      const t = clean(p.text)
      if (!src || !t || !["made", "received"].includes(p.direction)) continue
      found.push({ src, direction: p.direction, text: t, dueHint: clean(p.dueHint) })
    }
  }
  return found
}

/** One refresh: returns { promises, refreshedAt, processed }. Exposed for tests. */
async function refresh(ctx, repo, uid, now = Date.now()) {
  const [{ logs }, { contacts }] = await Promise.all([ctx.store.getOutreachLogs(uid), ctx.store.getContacts(uid)])
  const state = await repo.getState(uid)
  const sources = collectSources(logs || [], contacts || [], now)
  const todo = sources.filter((s) => state.sources[s.key] !== hash(s.text))
  const found = todo.length ? await extract(ctx.anthropic, todo) : []

  for (const s of todo) if (state.sources[s.key]) await repo.removeOpenFromSource(uid, s.key)
  const seen = new Set((await repo.list(uid)).map(dedupeKey))
  const createdAt = new Date(now).toISOString()
  const docs = []
  for (const f of found) {
    const doc = {
      id: crypto.randomUUID(),
      direction: f.direction,
      text: f.text,
      contactId: f.src.contactId,
      contactName: f.src.contactName,
      dueHint: f.dueHint,
      sourceLogId: f.src.logId,
      sourceKey: f.src.key,
      done: false,
      createdAt: Number.isFinite(new Date(f.src.date).getTime()) ? new Date(f.src.date).toISOString() : createdAt,
    }
    const k = dedupeKey(doc)
    if (seen.has(k)) continue
    seen.add(k)
    docs.push(doc)
  }
  await repo.insert(uid, docs)
  for (const s of todo) state.sources[s.key] = hash(s.text)
  const refreshedAt = createdAt
  await repo.setState(uid, { sources: state.sources, refreshedAt })
  return { promises: sortList(await repo.list(uid)), refreshedAt, processed: todo.length }
}

const sortList = (list) => list.map(publicView).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))

function register(app, ctx) {
  const repo = makeRepo(ctx)
  ctx.AI_ROUTES.push(/^\/api\/promises\/refresh$/)

  app.get("/api/promises", async (req, res) => {
    try {
      const uid = String(ctx.userId(req))
      const [list, state] = await Promise.all([repo.list(uid), repo.getState(uid)])
      res.json({ promises: sortList(list), refreshedAt: state.refreshedAt })
    } catch (e) {
      console.error("promises list:", e)
      res.status(500).json({ error: "Failed to load promises" })
    }
  })

  app.post("/api/promises/refresh", async (req, res) => {
    if (!ctx.anthropic) return res.status(503).json({ error: "Finding promises requires ANTHROPIC_API_KEY on the server" })
    try {
      const uid = String(ctx.userId(req))
      const out = await refresh(ctx, repo, uid)
      if (out.processed) ctx.markUserDataChanged?.(ctx.userId(req))
      res.json({ promises: out.promises, refreshedAt: out.refreshedAt })
    } catch (e) {
      console.error("promises refresh:", e.status || "", e.message)
      const status = e.status === 429 ? 429 : e.status >= 400 && e.status < 600 ? 502 : 500
      res.status(status).json({ error: status === 429 ? "Claude is busy right now. Try again in a minute." : ctx.formatAnthropicError(e) })
    }
  })

  app.patch("/api/promises/:id", async (req, res) => {
    try {
      const uid = String(ctx.userId(req))
      const p = await repo.setDone(uid, String(req.params.id), Boolean(req.body?.done))
      if (!p) return res.status(404).json({ error: "Promise not found" })
      res.json({ promise: publicView(p) })
    } catch (e) {
      console.error("promises patch:", e)
      res.status(500).json({ error: "Failed to update promise" })
    }
  })
}

module.exports = { register, _test: { refresh, makeRepo, collectSources, dedupeKey } }
