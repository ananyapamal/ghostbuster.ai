import React, { useState } from "react"
import { api } from "../../api"
import { formatContactName } from "../../formatters"

const EMPTY = { name: "", company: "", role: "", notes: "" }

export default function HomeQuickAddContact({ onContactAdded }) {
  const [form, setForm] = useState(EMPTY)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(null)

  function update(field, value) {
    setForm((f) => ({ ...f, [field]: value }))
    setSuccess(null)
  }

  async function onSubmit(e) {
    e.preventDefault()
    const name = form.name.trim()
    if (!name) return
    setBusy(true)
    setError(null)
    setSuccess(null)
    const payload = {
      name,
      company: form.company.trim(),
      role: form.role.trim(),
      notes: form.notes.trim(),
      email: "",
      phone: "",
      lastContacted: "",
      linkedin: "",
      website: "",
    }
    try {
      await api.createContact(payload)
      setForm(EMPTY)
      setSuccess(`${formatContactName(name)} added`)
      onContactAdded?.()
    } catch (err) {
      try {
        const local = JSON.parse(localStorage.getItem("gb_contacts") || "[]")
        const next = [...local, { ...payload, id: Date.now() }]
        localStorage.setItem("gb_contacts", JSON.stringify(next))
        setForm(EMPTY)
        setSuccess(`${formatContactName(name)} saved locally`)
        onContactAdded?.()
      } catch {
        setError(err.message || "Could not add contact")
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="cadence-panel cadence-quick-add" aria-labelledby="cadence-quick-add-title">
      <h2 id="cadence-quick-add-title" className="cadence-section-title">
        Quick add contact
      </h2>
      <p className="cadence-section-sub">Capture someone new in seconds</p>

      <form className="cadence-form-grid" onSubmit={onSubmit}>
        <div className="cadence-span-2">
          <label className="cadence-field-label" htmlFor="cadence-qa-name">
            Full name
          </label>
          <input
            id="cadence-qa-name"
            className="cadence-input"
            placeholder="Jordan Lee"
            value={form.name}
            onChange={(e) => update("name", e.target.value)}
            required
            autoComplete="name"
          />
        </div>
        <div>
          <label className="cadence-field-label" htmlFor="cadence-qa-company">
            Company
          </label>
          <input
            id="cadence-qa-company"
            className="cadence-input"
            placeholder="Acme Corp"
            value={form.company}
            onChange={(e) => update("company", e.target.value)}
            autoComplete="organization"
          />
        </div>
        <div>
          <label className="cadence-field-label" htmlFor="cadence-qa-role">
            Role or title
          </label>
          <input
            id="cadence-qa-role"
            className="cadence-input"
            placeholder="Recruiter"
            value={form.role}
            onChange={(e) => update("role", e.target.value)}
          />
        </div>
        <div className="cadence-span-2">
          <label className="cadence-field-label" htmlFor="cadence-qa-met">
            How you met
          </label>
          <input
            id="cadence-qa-met"
            className="cadence-input"
            placeholder="Career fair, coffee chat, LinkedIn…"
            value={form.notes}
            onChange={(e) => update("notes", e.target.value)}
          />
        </div>
        <button type="submit" className="cadence-btn-primary cadence-span-2" disabled={busy || !form.name.trim()}>
          {busy ? "Adding…" : "Add contact"}
        </button>
      </form>

      {error && <p className="cadence-form-feedback cadence-form-feedback--error">{error}</p>}
      {success && <p className="cadence-form-feedback cadence-form-feedback--success">{success}</p>}
    </section>
  )
}