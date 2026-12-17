/**
 * Opportunity Radar: Claude surfaces grounded networking signals (career leads, mentors,
 * collaborations, introductions between the user's contacts, shared interests, reconnects)
 * from the user's own contacts, outreach logs, applications and career goals.
 *
 *   GET   /api/radar           -> { signals, refreshedAt }
 *   POST  /api/radar/refresh   -> { signals, refreshedAt, logsUsed } (rate guarded, body.force skips)
 *   PATCH /api/radar/:id       -> { signal, reminder? }
 */
const crypto = require("node:crypto")

const TYPES = ["career", "mentor", "collaboration", "introduction", "shared_interest", "reconnect"]
const REMINDER_TYPES = new Set(["reconnect", "mentor", "career"])
const REFRESH_COOLDOWN_MS = 10 * 60 * 1000
const HISTORY_MS = 30 * 24 * 60 * 60 * 1000
const LOG_WINDOW_MS = 120 * 24 * 60 * 60 * 1000
const MAX_SIGNALS = 10

const SCHEMA = {
  type: "object",
  properties: {
    signals: {
      type: "array",
      items: {
        type: "object",
        properties: {
          type: { type: "string", enum: TYPES },
          title: { type: "string" },
          subtitle: { type: "string" },
          why: { type: "string" },
          suggestion: { type: "string" },
          contactIds: { type: "array", items: { type: "integer" } },
          tag: { type: "string" },
        },
        required: ["type", "title", "subtitle", "why", "suggestion", "contactIds", "tag"],
        additionalProperties: false,
      },
    },
  },
  required: ["signals"],
  additionalProperties: false,
}

const SYSTEM = `You are the Opportunity Radar inside GhostBuster, a networking app for students.
You read the user's own records (contacts, outreach logs, job applications, career goals) and surface up to ${MAX_SIGNALS} high-signal networking opportunities.

Signal types:
- career: a role, team or company lead reachable through a contact (a warm path)
- mentor: a contact who could mentor the user toward their goals
- collaboration: a contact to build, study or work on something with
- introduction: two of the user's OWN contacts who should meet each other (contactIds must contain both ids)
- shared_interest: a contact who shares a concrete interest with the user or a current pursuit
- reconnect: a contact worth checking in with now (gone quiet, or a timely reason)

Strict grounding rules:
- Use ONLY facts present in the records. Never invent people, companies, roles, events, dates or conversations.
- Every signal must cite contactIds taken from the records (the number after "contact #"). Cite only contacts the signal is about.
- "why" must reference concrete facts from the notes, outreach logs, applications or goals (for example the company, the note, the date of the last chat).
- If the data is thin, return fewer signals, or none. Quality over quantity. Do not pad.
- Do not repeat the same contact pairing or idea twice.

Writing style:
- title: short (under 70 characters), sentence case, e.g. "Warm path to the Stripe design team".
- subtitle: one short line of context, e.g. "Via Hannah Brooks (Figma)".
- why: 1 to 2 sentences, specific.
- suggestion: one short next action starting with a verb, e.g. "Ask Hannah for context on the team".
- tag: 1 to 3 words, e.g. "Warm path", "High match", "Timing", "1st degree", "Mentor fit".
- Never use em dashes or en dashes. Use commas, periods or parentheses instead.`

function line(label, value) {
  if (value === undefined || value === null || value === "") return ""
  const v = Array.isArray(value) ? value.join(", ") : typeof value === "object" ? JSON.stringify(value) : String(value)
  const t = v.replace(/\s+/g, " ").trim()
  return t ? `${label}: ${t.slice(0, 600)}\n` : ""
}

function stripDashes(s) {
  return String(s || "")
    .replace(/\s*[—–]\s*/g, ", ")
    .trim()
}

function toTime(v) {
  const t = v ? new Date(v).getTime() : NaN
  return Number.isFinite(t) ? t : 0
}

function todayPlus(days) {
  const d = new Date()
  d.setDate(d.getDate() + days)
  const p = (n) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/** Turns user data into compact text for Claude. Exported for tests. */
async function buildContext(store, uid, now = Date.now()) {
  const [contactsR, logsR, appsR, profileR] = await Promise.all([
    store.getContacts(uid),
    store.getOutreachLogs(uid),
    store.getApplications ? store.getApplications(uid) : { applications: [] },
    store.getProfile ? store.getProfile(uid) : { profile: {} },
  ])
  const contacts = (contactsR?.contacts || []).slice(0, 300)
  const byId = new Map(contacts.map((c) => [Number(c.id), c]))
  const logs = (logsR?.logs || [])
    .filter((l) => {
      const t = toTime(l.contactedAt || l.createdAt || l.date)
      return t && now - t <= LOG_WINDOW_MS
    })
    .sort((a, b) => toTime(b.contactedAt || b.date) - toTime(a.contactedAt || a.date))
    .slice(0, 200)
  const apps = (appsR?.applications || []).slice(0, 60)
  const profile = profileR?.profile || {}

  const parts = []
  if (profile.careerGoals) parts.push(`<career_goals>\n${String(profile.careerGoals).slice(0, 1500)}\n</career_goals>`)
  for (const c of contacts) {
    const memory = c.memory && typeof c.memory === "object" ? c.memory.summary || c.memory : c.memory
    parts.push(
      `<contact id="${c.id}">\ncontact #${c.id}\n` +
        line("Name", c.name) +
        line("Company", c.company) +
        line("Role", c.role) +
        line("Industry", c.industry) +
        line("Relationship", c.relationshipType) +
        line("Tags", c.tags) +
        line("Interests", c.interests) +
        line("Last contacted", c.lastContacted) +
        line("Notes", c.notes) +
        line("Memory", memory) +
        `</contact>`
    )
  }
  for (const l of logs) {
    const c = byId.get(Number(l.contactId))
    parts.push(
      `<outreach>\n` +
        line("Contact", c ? `${c.name} (contact #${c.id})` : "") +
        line("Date", String(l.contactedAt || l.date || "").slice(0, 10)) +
        line("Channel", l.channel) +
        line("Note", l.note || l.notes) +
        `</outreach>`
    )
  }
  for (const a of apps) {
    parts.push(`<application>\n` + line("Company", a.company) + line("Role", a.role || a.title) + line("Status", a.status) + `</application>`)
  }
  return { text: parts.join("\n\n"), contactIds: new Set(contacts.map((c) => Number(c.id))), contactCount: contacts.length, logsUsed: logs.length }
}

/** Validates and normalizes Claude's raw signals. Exported for tests. */
function sanitizeSignals(raw, validIds, nowIso = new Date().toISOString()) {
  const out = []
  for (const s of Array.isArray(raw) ? raw : []) {
    if (!s || !TYPES.includes(s.type)) continue
    const ids = [...new Set((Array.isArray(s.contactIds) ? s.contactIds : []).map(Number))]
    if (!ids.length || ids.some((id) => !validIds.has(id))) continue
    if (s.type === "introduction" && ids.length < 2) continue
    const title = stripDashes(s.title)
    const why = stripDashes(s.why)
    if (!title || !why) continue
    out.push({
      id: crypto.randomUUID(),
      type: s.type,
      title: title.slice(0, 140),
      subtitle: stripDashes(s.subtitle).slice(0, 160),
      why: why.slice(0, 600),
      suggestion: stripDashes(s.suggestion).slice(0, 200),
      contactIds: ids,
      tag: stripDashes(s.tag).slice(0, 24),
      approved: false,
      dismissed: false,
      createdAt: nowIso,
    })
    if (out.length >= MAX_SIGNALS) break
  }
  return out
}

function sortSignals(list) {
  return [...list].sort((a, b) => Number(a.dismissed) - Number(b.dismissed) || toTime(b.createdAt) - toTime(a.createdAt))
}

function strip(doc) {
  if (!doc) return doc
  const { _id, userId, ...rest } = doc
  return rest
}

/** Storage: Mongo when available, else in-memory per user. */
function makeRepo(ctx) {
  const mem = new Map() // uid -> { signals: [], refreshedAt }
  const memFor = (uid) => {
    if (!mem.has(uid)) mem.set(uid, { signals: [], refreshedAt: null })
    return mem.get(uid)
  }
  const mongo = () => ctx.useMongo() && ctx.getDb
  return {
    async list(uid) {
      if (mongo()) {
        const db = ctx.getDb()
        const [rows, meta] = await Promise.all([
          db.collection("radarSignals").find({ userId: String(uid) }).toArray(),
          db.collection("radarMeta").findOne({ userId: String(uid) }),
        ])
        return { signals: rows.map(strip), refreshedAt: meta?.refreshedAt || null }
      }
      const m = memFor(uid)
      return { signals: m.signals.map((s) => ({ ...s })), refreshedAt: m.refreshedAt }
    },
    async replace(uid, fresh, refreshedAt, logsUsed) {
      const cutoff = new Date(Date.now() - HISTORY_MS).toISOString()
      if (mongo()) {
        const db = ctx.getDb()
        const col = db.collection("radarSignals")
        await col.deleteMany({ userId: String(uid), approved: { $ne: true }, dismissed: { $ne: true } })
        await col.deleteMany({ userId: String(uid), createdAt: { $lt: cutoff } })
        if (fresh.length) await col.insertMany(fresh.map((s) => ({ ...s, userId: String(uid) })))
        await db
          .collection("radarMeta")
          .updateOne({ userId: String(uid) }, { $set: { userId: String(uid), refreshedAt, logsUsed } }, { upsert: true })
        return
      }
      const m = memFor(uid)
      m.signals = m.signals.filter((s) => (s.approved || s.dismissed) && s.createdAt >= cutoff).concat(fresh.map((s) => ({ ...s })))
      m.refreshedAt = refreshedAt
      m.logsUsed = logsUsed
    },
    async meta(uid) {
      if (mongo()) return (await ctx.getDb().collection("radarMeta").findOne({ userId: String(uid) })) || {}
      return memFor(uid)
    },
    async update(uid, id, patch) {
      if (mongo()) {
        const col = ctx.getDb().collection("radarSignals")
        const q = { userId: String(uid), id: String(id) }
        await col.updateOne(q, { $set: patch })
        return strip(await col.findOne(q)) || null
      }
      const s = memFor(uid).signals.find((x) => x.id === String(id))
      if (!s) return null
      Object.assign(s, patch)
      return { ...s }
    },
  }
}

function register(app, ctx) {
  const repo = makeRepo(ctx)
  const inFlight = new Set()
  ctx.AI_ROUTES?.push(/^\/api\/radar\/refresh$/)

  app.get("/api/radar", async (req, res) => {
    try {
      const uid = ctx.userId(req)
      const { signals, refreshedAt } = await repo.list(uid)
      const meta = await repo.meta(uid)
      res.json({ signals: sortSignals(signals), refreshedAt, logsUsed: meta?.logsUsed ?? null })
    } catch (e) {
      console.error("radar list", e)
      res.status(500).json({ error: "Could not load Opportunity Radar" })
    }
  })

  app.post("/api/radar/refresh", async (req, res) => {
    const uid = ctx.userId(req)
    if (!ctx.anthropic) return res.status(503).json({ error: "AI is not configured on the server, so signals cannot be refreshed." })
    if (inFlight.has(uid)) return res.status(429).json({ error: "A refresh is already running. Try again in a moment." })
    try {
      const meta = await repo.meta(uid)
      const last = toTime(meta?.refreshedAt)
      if (!req.body?.force && last && Date.now() - last < REFRESH_COOLDOWN_MS) {
        const mins = Math.ceil((REFRESH_COOLDOWN_MS - (Date.now() - last)) / 60000)
        return res.status(429).json({ error: `Signals were refreshed recently. Try again in ${mins} minute${mins === 1 ? "" : "s"}.`, rateLimited: true })
      }
      inFlight.add(uid)
      const context = await buildContext(ctx.store, uid)
      let fresh = []
      if (context.contactCount > 0) {
        const message = await ctx.anthropic.messages.create(
          {
            model: ctx.CLAUDE_MODEL,
            max_tokens: 4000,
            system: SYSTEM,
            output_config: { format: { type: "json_schema", schema: SCHEMA } },
            messages: [
              {
                role: "user",
                content: `Today is ${todayPlus(0)}. Here are my records.\n\n${context.text}\n\nReturn up to ${MAX_SIGNALS} grounded signals.`,
              },
            ],
          },
          { timeout: 120_000 }
        )
        const text = ctx.extractAssistantText ? ctx.extractAssistantText(message.content) : (message.content || []).map((b) => b.text || "").join("")
        let parsed = {}
        try {
          parsed = JSON.parse(text)
        } catch {
          parsed = {}
        }
        fresh = sanitizeSignals(parsed.signals, context.contactIds)
      }
      const refreshedAt = new Date().toISOString()
      await repo.replace(uid, fresh, refreshedAt, context.logsUsed)
      const { signals } = await repo.list(uid)
      res.json({ signals: sortSignals(signals), refreshedAt, logsUsed: context.logsUsed })
    } catch (e) {
      console.error("radar refresh", e)
      const status = Number(e?.status)
      const code = status === 429 || status === 402 || status === 529 ? (status === 529 ? 503 : status) : 502
      res.status(code).json({ error: ctx.formatAnthropicError ? ctx.formatAnthropicError(e) : "Could not refresh signals" })
    } finally {
      inFlight.delete(uid)
    }
  })

  app.patch("/api/radar/:id", async (req, res) => {
    try {
      const uid = ctx.userId(req)
      const patch = {}
      if (typeof req.body?.approved === "boolean") patch.approved = req.body.approved
      if (typeof req.body?.dismissed === "boolean") patch.dismissed = req.body.dismissed
      if (!Object.keys(patch).length) return res.status(400).json({ error: "Send approved or dismissed." })
      const before = (await repo.list(uid)).signals.find((s) => s.id === String(req.params.id))
      if (!before) return res.status(404).json({ error: "Signal not found" })
      const signal = await repo.update(uid, req.params.id, patch)
      let reminder
      if (patch.approved && !before.approved && REMINDER_TYPES.has(signal.type)) {
        const contactsR = await ctx.store.getContacts(uid)
        const contact = (contactsR?.contacts || []).find((c) => Number(c.id) === Number(signal.contactIds?.[0]))
        if (contact?.name) {
          const reason = signal.suggestion || signal.title
          const r = await ctx.store.createReminder(uid, {
            contactName: contact.name,
            reason,
            customReason: reason,
            dueDate: todayPlus(2),
            done: false,
          })
          reminder = r?.reminder || r
        }
      }
      ctx.markUserDataChanged?.(uid)
      res.json(reminder ? { signal, reminder } : { signal })
    } catch (e) {
      console.error("radar update", e)
      res.status(500).json({ error: "Could not update the signal" })
    }
  })
}

module.exports = { register, buildContext, sanitizeSignals, sortSignals, TYPES }
