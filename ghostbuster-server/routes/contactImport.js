/** Bulk contact import: POST /api/contacts/import { contacts: [...] } (max 500). Skips duplicates. */
const MAX = 500
const str = (v, n = 500) => (typeof v === "string" ? v.trim().slice(0, n) : v == null ? "" : String(v).trim().slice(0, n))

function register(app, ctx) {
  const { store } = ctx
  app.post("/api/contacts/import", async (req, res) => {
    const rows = req.body?.contacts
    if (!Array.isArray(rows)) return res.status(400).json({ error: "contacts must be an array" })
    if (rows.length > MAX) return res.status(400).json({ error: `You can import up to ${MAX} contacts at a time` })
    const uid = ctx.userId(req)
    try {
      const { contacts: existing = [] } = await store.getContacts(uid)
      const emails = new Set()
      const nameCo = new Set()
      const key = (name, company) => `${name.toLowerCase()}|${company.toLowerCase()}`
      for (const c of existing) {
        if (c.email) emails.add(String(c.email).trim().toLowerCase())
        nameCo.add(key(str(c.name), str(c.company)))
      }
      let created = 0
      let skipped = 0
      let invalid = 0
      for (const r of rows) {
        const name = str(r?.name, 200)
        if (!name) {
          invalid++
          continue
        }
        const email = str(r.email, 320).toLowerCase()
        const company = str(r.company, 200)
        if ((email && emails.has(email)) || nameCo.has(key(name, company))) {
          skipped++
          continue
        }
        await store.createContact(uid, {
          name,
          email,
          company,
          role: str(r.role, 200),
          phone: str(r.phone, 60),
          linkedin: str(r.linkedin, 500),
          notes: str(r.notes, 5000),
          location: str(r.location, 120),
          industry: str(r.industry, 80),
          tags: Array.isArray(r.tags) ? r.tags : str(r.tags),
          interests: Array.isArray(r.interests) ? r.interests : str(r.interests),
        })
        if (email) emails.add(email)
        nameCo.add(key(name, company))
        created++
      }
      if (created) ctx.markUserDataChanged(uid)
      res.json({ created, skipped, invalid })
    } catch (e) {
      console.error("Contact import failed:", e)
      res.status(500).json({ error: "Import failed" })
    }
  })
}

module.exports = { register }
