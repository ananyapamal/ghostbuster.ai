import React, { useMemo } from "react"
import { isReminderOverdue, getReminderDueStatus } from "../../reminderUtils"
import { formatContactName, formatLastTouch } from "../../formatters"

function daysSinceLastTouch(contact) {
  const ms = contact?.lastContacted ? new Date(contact.lastContacted).getTime() : 0
  if (!ms || Number.isNaN(ms)) return Infinity
  return Math.floor((Date.now() - ms) / (24 * 60 * 60 * 1000))
}

function warmthLabel(days) {
  if (days === Infinity) return { label: "No touch yet", tone: "upcoming" }
  if (days <= 21) return { label: "Warm", tone: "warm" }
  if (days <= 45) return { label: "Check in", tone: "today" }
  return { label: "Overdue", tone: "overdue" }
}

function reminderTone(r) {
  if (isReminderOverdue(r)) return "overdue"
  const status = getReminderDueStatus(r)
  if (status.today) return "today"
  return "upcoming"
}

function formatDue(iso) {
  if (!iso) return "—"
  try {
    return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" })
  } catch {
    return iso
  }
}

/**
 * @param {{ contacts, reminders, onCompose, setPage }} props
 */
export default function HomeFollowUpsTable({ contacts, reminders, onCompose, setPage }) {
  const rows = useMemo(() => {
    const byName = new Map()
    const contactByName = new Map(
      contacts.map((c) => [String(c.name || "").trim().toLowerCase(), c])
    )

    for (const r of reminders) {
      if (r.done) continue
      const key = String(r.contactName || "").trim().toLowerCase()
      if (!key) continue
      const c = contactByName.get(key)
      byName.set(key, {
        id: `rem-${r.id}`,
        name: r.contactName,
        company: c?.company || "",
        due: r.dueDate,
        statusLabel: isReminderOverdue(r) ? "Overdue" : getReminderDueStatus(r).today ? "Due today" : "Scheduled",
        tone: reminderTone(r),
        contact: c,
        priority: isReminderOverdue(r) ? 0 : getReminderDueStatus(r).today ? 1 : 2,
      })
    }

    for (const c of contacts) {
      const days = daysSinceLastTouch(c)
      const warm = warmthLabel(days)
      if (warm.tone !== "today" && warm.tone !== "overdue") continue
      const key = String(c.name || "").trim().toLowerCase()
      if (!key || byName.has(key)) continue
      byName.set(key, {
        id: `warm-${c.id}`,
        name: c.name,
        company: c.company || "",
        due: c.lastContacted,
        statusLabel: warm.label,
        tone: warm.tone,
        contact: c,
        priority: warm.tone === "overdue" ? 1 : 3,
      })
    }

    return [...byName.values()]
      .sort((a, b) => a.priority - b.priority || String(a.due).localeCompare(String(b.due)))
      .slice(0, 8)
  }, [contacts, reminders])

  return (
    <section className="cadence-panel" aria-labelledby="cadence-followups-title">
      <div className="cadence-section-head">
        <div>
          <h2 id="cadence-followups-title" className="cadence-section-title">
            Follow-ups
          </h2>
          <p className="cadence-section-sub">Who needs your attention this week</p>
        </div>
        <button type="button" className="cadence-ghost-link" onClick={() => setPage("reminders")}>
          View all
        </button>
      </div>

      <div className="cadence-table-wrap">
        {rows.length === 0 ? (
          <p className="cadence-table-msg">You&apos;re caught up — add reminders or log outreach to see follow-ups here.</p>
        ) : (
          <table className="cadence-table">
            <thead>
              <tr>
                <th scope="col">Contact</th>
                <th scope="col">Company</th>
                <th scope="col">Due</th>
                <th scope="col">Status</th>
                <th scope="col">
                  <span className="visually-hidden">Action</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>{formatContactName(row.name)}</td>
                  <td>{row.company?.trim() || "—"}</td>
                  <td>{row.id.startsWith("rem-") ? formatDue(row.due) : formatLastTouch(row.due) || "—"}</td>
                  <td>
                    <span className="cadence-pill" data-tone={row.tone}>
                      {row.statusLabel}
                    </span>
                  </td>
                  <td>
                    <button type="button" className="cadence-btn-ghost" onClick={() => onCompose(row.contact)}>
                      Message
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  )
}