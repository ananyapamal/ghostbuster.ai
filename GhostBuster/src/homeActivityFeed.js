import {
  getReminderDueStatus,
  getReminderUrgency,
  getReminderUrgencyStyle,
} from "./reminderUtils"
import { pipelineFromLegacy, pipelineMeta } from "./applicationPipeline"
import { formatContactName, formatActivityTime } from "./formatters"

function parseDay(iso) {
  const t = new Date(iso).getTime()
  return Number.isNaN(t) ? 0 : t
}

function contactAddedMs(contact) {
  const idT = Number(contact.id) || 0
  if (idT > 1e12) return idT
  return 0
}

export function entityCreatedMs(id, createdAt) {
  const fromDate = createdAt ? parseDay(createdAt) : 0
  const fromId = Number(id) || 0
  if (fromId > 1e12) return fromId
  return fromDate || fromId
}

function applicationActivityTs(application) {
  return (
    parseDay(application?.updatedAt) ||
    parseDay(application?.appliedAt) ||
    parseDay(application?.createdAt) ||
    entityCreatedMs(application?.id) ||
    0
  )
}

/** @typedef {{ id: string, kind: string, ts: number, accent: string, title: string, detail: string, page: string, icon: string }} HomeActivityItem */

/**
 * @param {{ contacts, applications, outreachLogs, resumeUpdates, reminders }} data
 * @returns {HomeActivityItem[]}
 */
export function buildHomeActivityFeed({ contacts, applications, outreachLogs, resumeUpdates, reminders }) {
  const items = []
  const contactById = new Map(contacts.map((c) => [c.id, c]))

  for (const c of contacts) {
    const ts = parseDay(c.createdAt) || contactAddedMs(c)
    if (!ts) continue
    const name = formatContactName(c.name)
    const meta = [c.role, c.company].filter(Boolean).join(" · ")
    items.push({
      id: `contact-${c.id}`,
      kind: "contact",
      ts,
      accent: "#4fc3f7",
      icon: "person_add",
      title: `Contact added · ${name}`,
      detail: meta || "Saved to your network",
      page: "contacts",
    })
  }

  for (const a of applications) {
    const ts = applicationActivityTs(a)
    if (!ts) continue
    const pipe = pipelineMeta(pipelineFromLegacy(a))
    const company = a.company?.trim() || "Company"
    const role = a.role?.trim()
    items.push({
      id: `app-${a.id}`,
      kind: "application",
      ts,
      accent: "#6eb5ff",
      icon: "work",
      title: `${company} · ${pipe.label}`,
      detail: role || a.statusNote?.trim() || "Application pipeline",
      page: "applications",
    })
  }

  for (const log of outreachLogs) {
    const person = contactById.get(log.contactId)
    const ts = parseDay(log.contactedAt) || Number(log.id) || 0
    const ch = log.channel ? String(log.channel) : "Touchpoint"
    const note = log.note?.trim()
    items.push({
      id: `log-${log.id}`,
      kind: "outreach",
      ts,
      accent: "#5be4d8",
      icon: "send",
      title: person?.name ? `${person.name} · ${ch}` : `Outreach · ${ch}`,
      detail: note || "Logged touchpoint",
      page: "tracker",
    })
  }

  for (const u of resumeUpdates) {
    const ts = parseDay(u.createdAt) || parseDay(u.effectiveDate) || Number(u.id) || 0
    items.push({
      id: `up-${u.id}`,
      kind: "update",
      ts,
      accent: "#b482ff",
      icon: "description",
      title: u.title || "Résumé update",
      detail: typeof u.details === "string" ? u.details.replace(/\s+/g, " ").trim().slice(0, 120) : "",
      page: "updates",
    })
  }

  for (const r of reminders) {
    const ts = entityCreatedMs(r.id)
    if (!ts) continue
    const reason = (r.customReason || r.reason || "Follow up")?.replace(/\s+/g, " ").trim()
    if (r.done) {
      items.push({
        id: `rem-done-${r.id}`,
        kind: "reminder",
        ts,
        accent: "#7dd87d",
        icon: "task_alt",
        title: `Reminder completed · ${r.contactName || "Contact"}`,
        detail: reason,
        page: "reminders",
      })
      continue
    }
    const status = getReminderDueStatus(r)
    const urgency = getReminderUrgency(r)
    const urgencyStyle = getReminderUrgencyStyle(urgency)
    const dueLabel = r.dueDate ? formatActivityTime(parseDay(r.dueDate)) : null
    items.push({
      id: `rem-${r.id}`,
      kind: "reminder",
      ts,
      accent: urgencyStyle.color,
      icon: "notifications",
      title: `Reminder set · ${r.contactName || "Contact"}`,
      detail: [status.overdue ? "Overdue" : null, reason, dueLabel ? `Due ${dueLabel}` : null].filter(Boolean).join(" · "),
      page: "notifications",
    })
  }

  items.sort((a, b) => b.ts - a.ts)
  return items
}