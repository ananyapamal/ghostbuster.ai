import React, { useEffect, useMemo, useState } from "react"
import { api } from "../api"
import { cx, Icon, Button, Avatar, Badge, Field, INPUT_CLASS, EmptyNote, parseDay, daysSince, formatDate, healthOf } from "./ui"

const TOUCHPOINT_TYPES = ["Email", "Coffee chat", "Call", "Meeting", "LinkedIn message", "Event", "Other"]
const CHANNEL_ICONS = {
  Email: "mail",
  "Coffee chat": "local_cafe",
  Call: "call",
  Meeting: "groups",
  "LinkedIn message": "chat",
  Event: "event",
}
const TARGET_DAYS = 21

const SMALL_INPUT =
  "w-full rounded bg-light-surface-container-lowest border border-light-outline-variant px-3 py-2 text-body-sm font-body text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"

function isoDay(d = new Date()) {
  const p = (n) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

const EDIT_FIELDS = [
  ["name", "Full name", "text"],
  ["email", "Email", "email"],
  ["phone", "Phone", "tel"],
  ["company", "Company", "text"],
  ["role", "Job title", "text"],
  ["linkedin", "LinkedIn URL", "url"],
]

export default function ContactProfilePage({ contactId, setPage, openCompose, onDataChanged }) {
  const [contact, setContact] = useState(undefined) // undefined = loading, null = not found
  const [logs, setLogs] = useState(null)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState({})
  const [saving, setSaving] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [note, setNote] = useState({ channel: "Coffee chat", contactedAt: isoDay(), note: "" })
  const [savingNote, setSavingNote] = useState(false)

  async function load() {
    try {
      const [{ contacts }, logRes] = await Promise.all([api.getContacts(), api.getOutreachLogs(contactId)])
      const c = (contacts || []).find((x) => String(x.id) === String(contactId)) || null
      setContact(c)
      setLogs((logRes?.logs || []).filter((l) => String(l.contactId) === String(contactId)))
      setError("")
    } catch (e) {
      setError(e.message || "Could not load this contact.")
      setContact((prev) => (prev === undefined ? null : prev))
      setLogs((prev) => prev || [])
    }
  }

  useEffect(() => {
    setContact(undefined)
    setLogs(null)
    setEditing(false)
    setConfirmDelete(false)
    setNotice("")
    if (contactId != null) load()
    else setContact(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contactId])

  const sortedLogs = useMemo(
    () => [...(logs || [])].sort((a, b) => (parseDay(b.contactedAt) || 0) - (parseDay(a.contactedAt) || 0) || (b.id > a.id ? 1 : -1)),
    [logs]
  )

  const stats = useMemo(() => {
    const now = new Date()
    const months = []
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
      months.push({ y: d.getFullYear(), m: d.getMonth(), label: d.toLocaleDateString(undefined, { month: "short" }), count: 0 })
    }
    let recent = 0
    for (const l of logs || []) {
      const t = parseDay(l.contactedAt)
      if (t == null) continue
      if (daysSince(l.contactedAt) <= 90) recent++
      const d = new Date(t)
      const slot = months.find((x) => x.y === d.getFullYear() && x.m === d.getMonth())
      if (slot) slot.count++
    }
    const max = Math.max(1, ...months.map((x) => x.count))
    return { months, recent, max }
  }, [logs])

  const back = () => setPage("contacts")

  if (contact === undefined) {
    return (
      <>
        <BackLink onClick={back} />
        <section aria-label="Loading contact" className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-6 shadow-sm flex items-center gap-5 animate-pulse">
          <div className="w-14 h-14 rounded-full bg-light-surface-container-low" />
          <div className="flex-1 flex flex-col gap-2">
            <div className="h-6 w-1/3 rounded bg-light-surface-container-low" />
            <div className="h-4 w-1/2 rounded bg-light-surface-container-low" />
          </div>
        </section>
      </>
    )
  }

  if (contact === null) {
    return (
      <>
        <BackLink onClick={back} />
        {error && <ErrorBox>{error}</ErrorBox>}
        <EmptyNote icon="person_off">This contact could not be found. It may have been deleted.</EmptyNote>
      </>
    )
  }

  const health = healthOf(contact)
  const days = health.days
  const ratio = days == null ? 0 : Math.max(0, 1 - days / 60)
  const healthColor = health.tone === "success" ? "bg-success" : health.tone === "warning" ? "bg-warning" : "bg-light-error"
  const healthText = health.tone === "success" ? "text-success" : health.tone === "warning" ? "text-warning" : "text-light-error"
  const healthIconBox =
    health.tone === "success"
      ? "bg-success-container text-success"
      : health.tone === "warning"
        ? "bg-warning-container text-warning"
        : "bg-light-error-container text-light-error"

  function startEdit() {
    setForm({
      name: contact.name || "",
      email: contact.email || "",
      phone: contact.phone || "",
      company: contact.company || "",
      role: contact.role || "",
      linkedin: contact.linkedin || "",
      notes: contact.notes || "",
    })
    setEditing(true)
    setNotice("")
  }

  async function saveEdit(e) {
    e.preventDefault()
    if (!form.name.trim() || saving) return
    setSaving(true)
    setError("")
    try {
      await api.updateContact(contact.id, { ...form, name: form.name.trim() })
      setEditing(false)
      setNotice("Contact updated.")
      await load()
      onDataChanged?.()
    } catch (err) {
      setError(err.message || "Could not save changes.")
    } finally {
      setSaving(false)
    }
  }

  async function createFollowUp() {
    setError("")
    try {
      const due = new Date()
      due.setDate(due.getDate() + 3)
      await api.createReminder({
        contactName: contact.name,
        reason: "Follow up",
        customReason: "",
        dueDate: isoDay(due),
        done: false,
      })
      setNotice(`Follow-up reminder created for ${formatDate(isoDay(due))}.`)
      onDataChanged?.()
    } catch (err) {
      setError(err.message || "Could not create the follow-up.")
    }
  }

  async function remove() {
    setError("")
    try {
      await api.deleteContact(contact.id)
      onDataChanged?.()
      setPage("contacts")
    } catch (err) {
      setError(err.message || "Could not delete this contact.")
      setConfirmDelete(false)
    }
  }

  async function saveNote(e) {
    e.preventDefault()
    if (savingNote || !note.contactedAt) return
    setSavingNote(true)
    setError("")
    try {
      await api.createOutreachLog({ contactId: contact.id, contactedAt: note.contactedAt, channel: note.channel, note: note.note.trim() })
      setNote((n) => ({ ...n, note: "" }))
      await load()
      onDataChanged?.()
    } catch (err) {
      setError(err.message || "Could not save this touchpoint.")
    } finally {
      setSavingNote(false)
    }
  }

  async function removeLog(id) {
    setError("")
    try {
      await api.deleteOutreachLog(id)
      await load()
      onDataChanged?.()
    } catch (err) {
      setError(err.message || "Could not delete this touchpoint.")
    }
  }

  const roleLine = [contact.role, contact.company].filter(Boolean).join(" at ")

  return (
    <>
      <BackLink onClick={back} />

      <section aria-labelledby="contact-name-heading" className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-6 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5 min-w-0">
          <Avatar name={contact.name} size={56} />
          <div className="flex flex-col gap-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 id="contact-name-heading" className="font-headline text-headline-lg text-light-on-surface break-words">
                {contact.name}
              </h1>
              <Badge tone={health.tone}>{health.label}</Badge>
              {contact.source === "gmail" && <Badge tone="lavender">From Gmail</Badge>}
              {contact.pinned && <Badge tone="neutral">Pinned</Badge>}
            </div>
            {roleLine && <p className="text-body-lg font-body text-light-on-surface-variant">{roleLine}</p>}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 pt-0.5">
              {contact.email && (
                <a href={`mailto:${contact.email}`} className="inline-flex items-center gap-1.5 text-light-primary hover:underline min-w-0">
                  <Icon name="mail" size={16} />
                  <span className="text-body-sm font-body break-all">{contact.email}</span>
                </a>
              )}
              {contact.phone && (
                <a href={`tel:${contact.phone}`} className="inline-flex items-center gap-1.5 text-light-on-surface-variant hover:text-light-primary">
                  <Icon name="call" size={16} />
                  <span className="text-body-sm font-body">{contact.phone}</span>
                </a>
              )}
              <span className="inline-flex items-center gap-1.5 text-light-on-surface-variant">
                <Icon name="schedule" size={16} />
                <span className="font-mono text-mono-sm tabular-nums">
                  Last touchpoint: {contact.lastContacted ? formatDate(contact.lastContacted) : "none yet"}
                </span>
              </span>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Button size="sm" icon="mail" onClick={() => openCompose?.({ contactId: contact.id })}>
            Send Message
          </Button>
          <Button size="sm" variant="soft" icon="edit" onClick={editing ? () => setEditing(false) : startEdit}>
            {editing ? "Cancel edit" : "Edit"}
          </Button>
          <Button size="sm" variant="secondary" icon="add_alert" iconClassName="text-light-primary" onClick={createFollowUp}>
            Create Follow-up
          </Button>
          <Button size="sm" variant="danger" icon="delete" onClick={() => setConfirmDelete(true)}>
            Delete
          </Button>
        </div>
      </section>

      {notice && (
        <div role="status" className="flex items-center justify-between gap-3 rounded-md border border-lavender-border bg-lavender-soft/60 px-4 py-3 text-body-sm font-body text-light-on-surface">
          <span className="inline-flex items-center gap-2">
            <Icon name="check_circle" size={18} className="text-success" />
            {notice}
          </span>
          <button type="button" onClick={() => setNotice("")} className="text-label-md font-label text-light-on-surface-variant hover:text-light-on-surface">
            Dismiss
          </button>
        </div>
      )}
      {error && <ErrorBox>{error}</ErrorBox>}

      {confirmDelete && (
        <section role="alertdialog" aria-labelledby="delete-heading" className="rounded-md bg-light-error-container border border-light-error/40 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h2 id="delete-heading" className="text-title-md font-title text-light-on-surface">
              Delete {contact.name}?
            </h2>
            <p className="text-body-sm font-body text-light-on-surface-variant">This removes the contact and can't be undone.</p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Button size="sm" variant="secondary" onClick={() => setConfirmDelete(false)}>
              Cancel
            </Button>
            <Button size="sm" variant="danger" icon="delete" onClick={remove}>
              Delete contact
            </Button>
          </div>
        </section>
      )}

      {editing && (
        <form onSubmit={saveEdit} aria-labelledby="edit-heading" className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-6 shadow-sm flex flex-col gap-4">
          <h2 id="edit-heading" className="font-headline text-headline-sm text-light-on-surface">
            Edit contact
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {EDIT_FIELDS.map(([k, label, type]) => (
              <Field key={k} label={k === "name" ? `${label} *` : label} htmlFor={`edit-${k}`}>
                <input
                  id={`edit-${k}`}
                  type={type}
                  required={k === "name"}
                  value={form[k]}
                  onChange={(e) => setForm((f) => ({ ...f, [k]: e.target.value }))}
                  className={INPUT_CLASS}
                />
              </Field>
            ))}
            <Field label="Notes" htmlFor="edit-notes" className="sm:col-span-2">
              <textarea id="edit-notes" rows={4} value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} className={INPUT_CLASS} />
            </Field>
          </div>
          <div className="flex flex-wrap justify-end gap-2.5">
            <Button variant="secondary" onClick={() => setEditing(false)}>
              Cancel
            </Button>
            <Button type="submit" icon="check" disabled={saving || !form.name.trim()}>
              {saving ? "Saving..." : "Save changes"}
            </Button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        <div className="xl:col-span-4 flex flex-col gap-6">
          <section aria-labelledby="contact-health-heading" className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 shadow-sm flex flex-col gap-3.5">
            <header className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className={cx("w-7 h-7 rounded flex items-center justify-center shrink-0", healthIconBox)}>
                  <Icon name="favorite" size={16} />
                </span>
                <h2 id="contact-health-heading" className="text-title-md font-title text-light-on-surface whitespace-nowrap">
                  Relationship health
                </h2>
              </div>
              <Badge tone={health.tone}>{health.label}</Badge>
            </header>
            <div className="flex flex-col gap-1.5">
              <div
                className="h-2.5 w-full rounded-full overflow-hidden bg-light-surface-container-low"
                role="progressbar"
                aria-valuenow={Math.round(ratio * 100)}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Relationship health"
              >
                <div className={cx("h-full rounded-full", healthColor)} style={{ width: `${Math.round(ratio * 100)}%` }} />
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-label-sm font-label text-light-on-surface-variant">Target: every {TARGET_DAYS}d</span>
                <span className={cx("font-mono text-mono-sm tabular-nums", healthText)}>
                  {days == null ? "No chats yet" : `${days}d since last chat`}
                </span>
              </div>
            </div>
            <div className="pt-2.5 border-t border-light-outline-variant flex items-end justify-between gap-3">
              <div className="flex flex-col gap-0.5">
                <span className="text-label-sm font-label text-light-on-surface">6-month cadence</span>
                <span className="text-body-sm font-body text-light-on-surface-variant tabular-nums">
                  {logs == null ? "Loading..." : `${stats.recent} ${stats.recent === 1 ? "touchpoint" : "touchpoints"} in 90d`}
                </span>
              </div>
              <div className="flex items-end gap-1.5 h-8" aria-label="Touchpoints per month over the last 6 months">
                {stats.months.map((m, i) => (
                  <span
                    key={`${m.y}-${m.m}`}
                    title={`${m.label}: ${m.count} ${m.count === 1 ? "touchpoint" : "touchpoints"}`}
                    className={cx("w-2 rounded-sm", m.count === 0 ? "bg-light-surface-container-low" : i === 5 ? "bg-light-primary" : "bg-light-primary/60")}
                    style={{ height: m.count === 0 ? 4 : 8 + Math.round((m.count / stats.max) * 24) }}
                  />
                ))}
              </div>
            </div>
          </section>

          <section aria-labelledby="prof-bg-heading" className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 shadow-sm flex flex-col gap-3">
            <header className="flex items-center justify-between gap-2">
              <h2 id="prof-bg-heading" className="text-title-md font-title text-light-on-surface">
                Professional background
              </h2>
              <Icon name="work_outline" size={18} className="text-light-on-surface-variant" />
            </header>
            <p className="text-body-sm font-body text-light-on-surface">{roleLine || "No role or company yet."}</p>
            {contact.notes ? (
              <p className="text-body-sm font-body text-light-on-surface-variant text-pretty whitespace-pre-line">{contact.notes}</p>
            ) : (
              <p className="text-body-sm font-body text-light-on-surface-variant">No notes yet. Use Edit to add background.</p>
            )}
            {(contact.linkedin || contact.website) && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {contact.linkedin && (
                  <a href={contact.linkedin} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-light-surface-container-low text-light-primary hover:underline">
                    <Icon name="open_in_new" size={14} />
                    <span className="text-label-sm font-label">LinkedIn</span>
                  </a>
                )}
                {contact.website && (
                  <a href={contact.website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-light-surface-container-low text-light-primary hover:underline">
                    <Icon name="language" size={14} />
                    <span className="text-label-sm font-label">Website</span>
                  </a>
                )}
              </div>
            )}
          </section>
        </div>

        <div className="xl:col-span-8 flex flex-col gap-6">
          <section aria-labelledby="composer-heading" className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 shadow-sm flex flex-col gap-4">
            <h2 id="composer-heading" className="text-title-lg font-title text-light-on-surface">
              Add interaction
            </h2>
            <form onSubmit={saveNote} className="flex flex-col gap-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="text-label-sm font-label text-light-on-surface-variant">Touchpoint type</span>
                  <select value={note.channel} onChange={(e) => setNote((n) => ({ ...n, channel: e.target.value }))} className={SMALL_INPUT}>
                    {TOUCHPOINT_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-label-sm font-label text-light-on-surface-variant">Date</span>
                  <input
                    type="date"
                    required
                    max={isoDay()}
                    value={note.contactedAt}
                    onChange={(e) => setNote((n) => ({ ...n, contactedAt: e.target.value }))}
                    className={cx(SMALL_INPUT, "tabular-nums")}
                  />
                </label>
              </div>
              <textarea
                rows={3}
                aria-label="Note"
                value={note.note}
                onChange={(e) => setNote((n) => ({ ...n, note: e.target.value }))}
                placeholder="What did you talk about? Add key takeaways or commitments..."
                className="w-full rounded bg-light-surface-container-lowest border border-light-outline-variant px-3 py-2.5 text-body-md font-body text-light-on-surface placeholder:text-light-on-surface-variant/70 focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
              />
              <div className="flex items-center justify-end gap-3">
                <Button type="submit" disabled={savingNote}>
                  {savingNote ? "Saving..." : "Save note"}
                </Button>
              </div>
            </form>
          </section>

          <section aria-labelledby="history-heading" className="flex flex-col gap-4">
            <h2 id="history-heading" className="font-headline text-headline-sm text-light-on-surface">
              Conversation history
            </h2>
            {logs == null ? (
              <EmptyNote icon="hourglass_empty">Loading conversation history...</EmptyNote>
            ) : sortedLogs.length === 0 ? (
              <EmptyNote icon="forum">No touchpoints logged yet. Add one above after you talk.</EmptyNote>
            ) : (
              <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant shadow-sm divide-y divide-light-outline-variant">
                {sortedLogs.map((l) => (
                  <article key={l.id} className="p-5 flex flex-col gap-2.5">
                    <header className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-8 h-8 rounded-full bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant flex items-center justify-center shrink-0">
                          <Icon name={CHANNEL_ICONS[l.channel] || "edit_note"} size={16} />
                        </span>
                        <Badge tone="neutral">{l.channel || "Touchpoint"}</Badge>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">{formatDate(l.contactedAt)}</span>
                        <button
                          type="button"
                          onClick={() => removeLog(l.id)}
                          aria-label="Delete touchpoint"
                          title="Delete touchpoint"
                          className="inline-flex items-center justify-center w-8 h-8 rounded text-light-on-surface-variant hover:bg-light-error-container hover:text-light-error transition-colors duration-state-change"
                        >
                          <Icon name="delete" size={18} />
                        </button>
                      </div>
                    </header>
                    {l.note ? (
                      <p className="text-body-md font-body text-light-on-surface-variant text-pretty pl-10 whitespace-pre-line">{l.note}</p>
                    ) : (
                      <p className="text-body-sm font-body text-light-on-surface-variant/70 pl-10">No note</p>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </>
  )
}

function BackLink({ onClick }) {
  return (
    <nav aria-label="Breadcrumb">
      <button type="button" onClick={onClick} className="inline-flex items-center gap-1.5 text-light-on-surface-variant hover:text-light-primary transition-colors duration-state-change">
        <Icon name="arrow_back" size={18} />
        <span className="text-label-lg font-label">Back to My Network</span>
      </button>
    </nav>
  )
}

function ErrorBox({ children }) {
  return (
    <div role="alert" className="rounded-md border border-light-error/40 bg-light-error-container px-4 py-3 text-body-sm font-body text-light-error">
      {children}
    </div>
  )
}
