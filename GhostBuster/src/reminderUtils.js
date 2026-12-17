/** Date-only helpers for reminders (no auto-complete on due date). */

export function parseDueDay(value) {
  if (!value) return null
  const s = String(value).trim().slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null
  const [y, m, d] = s.split("-").map(Number)
  return new Date(y, m - 1, d)
}

export function todayDay() {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth(), now.getDate())
}

/** YYYY-MM-DD in local time */
export function formatDayIso(date) {
  const d = date instanceof Date ? date : new Date(date)
  if (Number.isNaN(d.getTime())) return ""
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, "0")
  const day = String(d.getDate()).padStart(2, "0")
  return `${y}-${m}-${day}`
}

/** Pending reminder due status — never implies done; user must check off manually. */
export function getReminderDueStatus(reminder) {
  if (!reminder || reminder.done) {
    return { overdue: false, dueToday: false, upcoming: false }
  }
  const due = parseDueDay(reminder.dueDate)
  if (!due) return { overdue: false, dueToday: false, upcoming: true }

  const today = todayDay()
  const dueMs = due.getTime()
  const todayMs = today.getTime()

  if (dueMs < todayMs) return { overdue: true, dueToday: false, upcoming: false }
  if (dueMs === todayMs) return { overdue: false, dueToday: true, upcoming: false }
  return { overdue: false, dueToday: false, upcoming: true }
}

export function isReminderOverdue(reminder) {
  return getReminderDueStatus(reminder).overdue
}

export function sortRemindersForDisplay(list) {
  return [...list].sort((a, b) => {
    if (Boolean(a.done) !== Boolean(b.done)) return a.done ? 1 : -1
    const ua = urgencyRank(getReminderUrgency(a))
    const ub = urgencyRank(getReminderUrgency(b))
    if (ua !== ub) return ua - ub
    const da = parseDueDay(a.dueDate)?.getTime() ?? Infinity
    const db = parseDueDay(b.dueDate)?.getTime() ?? Infinity
    if (da !== db) return da - db
    return String(a.contactName || "").localeCompare(String(b.contactName || ""))
  })
}

export function daysUntilDue(reminder) {
  if (!reminder || reminder.done) return null
  const due = parseDueDay(reminder.dueDate)
  if (!due) return null
  const today = todayDay()
  return Math.round((due.getTime() - today.getTime()) / (24 * 60 * 60 * 1000))
}

export function daysOverdue(reminder) {
  const days = daysUntilDue(reminder)
  if (days === null) return 0
  return days < 0 ? Math.abs(days) : 0
}

/** overdue | today | soon | upcoming | done */
export function getReminderUrgency(reminder) {
  if (!reminder || reminder.done) return "done"
  const status = getReminderDueStatus(reminder)
  if (status.overdue) return "overdue"
  if (status.dueToday) return "today"
  const days = daysUntilDue(reminder)
  if (days !== null && days > 0 && days <= 3) return "soon"
  return "upcoming"
}

function urgencyRank(urgency) {
  const order = { overdue: 0, today: 1, soon: 2, upcoming: 3, done: 4 }
  return order[urgency] ?? 3
}

export function getReminderUrgencyStyle(urgency) {
  // Status colors are reserved for follow-up health: rose overdue, amber due, indigo upcoming.
  switch (urgency) {
    case "overdue":
      return {
        label: "Overdue",
        color: "var(--gb-danger)",
        bg: "var(--gb-danger-soft)",
        border: "var(--gb-danger)",
        cardBg: "var(--gb-bg-elevated)",
        shadow: "none",
      }
    case "today":
      return {
        label: "Due today",
        color: "var(--gb-warning)",
        bg: "var(--gb-warning-soft)",
        border: "var(--gb-warning)",
        cardBg: "var(--gb-bg-elevated)",
        shadow: "none",
      }
    case "soon":
      return {
        label: "Due soon",
        color: "var(--gb-warning)",
        bg: "var(--gb-warning-soft)",
        border: "var(--gb-border)",
        cardBg: "var(--gb-bg-elevated)",
        shadow: "none",
      }
    case "upcoming":
      return {
        label: "Upcoming",
        color: "var(--gb-accent)",
        bg: "var(--gb-lavender-soft)",
        border: "var(--gb-lavender-border)",
        cardBg: "var(--gb-bg-elevated)",
        shadow: "none",
      }
    default:
      return {
        label: "Done",
        color: "var(--gb-text-faint)",
        bg: "var(--gb-surface-muted)",
        border: "var(--gb-border)",
        cardBg: "var(--gb-bg-elevated)",
        shadow: "none",
      }
  }
}

export function summarizePendingReminders(reminders) {
  const pending = (reminders || []).filter((r) => !r.done)
  const summary = { pending: pending.length, overdue: 0, today: 0, soon: 0, upcoming: 0 }
  for (const r of pending) {
    const u = getReminderUrgency(r)
    if (summary[u] !== undefined) summary[u] += 1
  }
  summary.attention = summary.overdue + summary.today
  return summary
}

export function reminderContactInitial(name) {
  const t = String(name || "").trim()
  if (!t) return "?"
  const parts = t.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
  return t.slice(0, 2).toUpperCase()
}

export function reminderDueLabel(reminder) {
  const urgency = getReminderUrgency(reminder)
  const due = parseDueDay(reminder?.dueDate)
  const formatted = due ? due.toLocaleDateString() : reminder?.dueDate || "No date"
  if (urgency === "overdue") {
    const d = daysOverdue(reminder)
    return d > 0 ? `${d} day${d !== 1 ? "s" : ""} overdue · ${formatted}` : `Overdue · ${formatted}`
  }
  if (urgency === "today") return `Due today · ${formatted}`
  if (urgency === "soon") {
    const d = daysUntilDue(reminder)
    return d != null ? `Due in ${d} day${d !== 1 ? "s" : ""} · ${formatted}` : formatted
  }
  return formatted
}
