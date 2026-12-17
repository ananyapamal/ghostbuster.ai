import React, { useEffect, useMemo, useState } from "react"
import { api } from "../api"
import { getReminderDueStatus, daysOverdue, sortRemindersForDisplay } from "../reminderUtils"
import { cx, Icon, Avatar, EmptyNote, formatToday, greeting, healthOf, parseDay } from "./ui"
import { RadarHomeCard, isActiveSignal, useRadarSignals } from "./OpportunityRadarPage"

const DAY = 86400000
const noDash = (s) => String(s || "").replace(/\s*—\s*/g, ". ")
const plural = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`

function KpiCard({ label, icon, value, meta, metaClass = "text-light-on-surface-variant", foot }) {
  return (
    <article className="h-full rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 shadow-sm flex flex-col justify-between gap-3">
      <header className="flex items-center justify-between gap-2">
        <h2 className="text-label-md font-label text-light-on-surface-variant">{label}</h2>
        <span className="w-8 h-8 rounded bg-lavender-soft text-light-primary flex items-center justify-center">
          <Icon name={icon} size={18} />
        </span>
      </header>
      <div className="flex items-baseline justify-between gap-2">
        <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">{value}</p>
        {meta && <span className={cx("text-label-sm font-label tabular-nums", metaClass)}>{meta}</span>}
      </div>
      <p className="text-body-sm font-body text-light-on-surface-variant">{foot}</p>
    </article>
  )
}

function Skeleton({ className = "" }) {
  return (
    <div
      className={cx(
        "rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 shadow-sm animate-pulse",
        className
      )}
    >
      <div className="h-3 w-1/3 rounded bg-light-surface-container-low mb-4" />
      <div className="h-6 w-1/4 rounded bg-light-surface-container-low mb-3" />
      <div className="h-3 w-2/3 rounded bg-light-surface-container-low" />
    </div>
  )
}

export default function HomePage({ setPage, openContact, openCompose, user, onDataChanged }) {
  const radar = useRadarSignals({ openCompose, onDataChanged })
  const radarSignals = radar.data.signals.filter(isActiveSignal)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [contacts, setContacts] = useState([])
  const [reminders, setReminders] = useState([])
  const [logs, setLogs] = useState([])
  const [profileName, setProfileName] = useState("")
  const [filter, setFilter] = useState("all")

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const [c, r, l, p] = await Promise.allSettled([
        api.getContacts(),
        api.getReminders(),
        api.getOutreachLogs(),
        api.getProfile(),
      ])
      if (cancelled) return
      if (c.status === "fulfilled") setContacts(c.value?.contacts || [])
      if (r.status === "fulfilled") setReminders(r.value?.reminders || [])
      if (l.status === "fulfilled") setLogs(l.value?.logs || [])
      if (p.status === "fulfilled") setProfileName(p.value?.profile?.name || "")
      if (c.status === "rejected" && r.status === "rejected") setError("Could not load your data. Try refreshing.")
      setLoading(false)
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const firstName = String(profileName || user?.name || "").trim().split(/\s+/)[0]

  const byName = useMemo(() => {
    const m = new Map()
    for (const c of contacts) if (c?.name) m.set(c.name.trim().toLowerCase(), c)
    return m
  }, [contacts])

  const due = useMemo(() => {
    const list = reminders.filter((r) => {
      const s = getReminderDueStatus(r)
      return !r.done && (s.overdue || s.dueToday)
    })
    return sortRemindersForDisplay(list)
  }, [reminders])
  const overdueCount = due.filter((r) => getReminderDueStatus(r).overdue).length
  const todayCount = due.length - overdueCount

  const now = new Date()
  const contactedThisMonth = contacts.filter((c) => {
    const t = parseDay(c.lastContacted)
    if (t == null) return false
    const d = new Date(t)
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()
  }).length
  const neverContacted = contacts.filter((c) => !c.lastContacted).length

  const recentLogs = logs.filter((l) => {
    const t = parseDay(l.contactedAt)
    return t != null && Date.now() - t <= 7 * DAY
  })
  const channelBreakdown = useMemo(() => {
    const counts = {}
    for (const l of recentLogs) {
      const k = String(l.channel || "other").trim().toLowerCase() || "other"
      counts[k] = (counts[k] || 0) + 1
    }
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([k, n]) => `${n} ${k}`)
      .join(" • ")
  }, [recentLogs])

  const health = useMemo(() => {
    const h = { healthy: 0, check: 0, cooling: 0 }
    for (const c of contacts) h[healthOf(c).key] += 1
    const total = contacts.length || 1
    const pct = (n) => Math.round((100 * n) / total)
    const score = Math.round(100 * (h.healthy / total) + 50 * (h.check / total))
    const label = score >= 70 ? "Strong" : score >= 40 ? "Steady" : "Needs attention"
    const tone =
      score >= 70 ? "bg-success-container text-success" : score >= 40 ? "bg-warning-container text-warning" : "bg-light-error-container text-light-error"
    return { ...h, pct, score, label, tone }
  }, [contacts])

  const cooling = useMemo(
    () =>
      contacts
        .map((c) => ({ c, h: healthOf(c) }))
        .filter((x) => x.h.key === "cooling")
        .sort((a, b) => (b.h.days ?? Infinity) - (a.h.days ?? Infinity))
        .slice(0, 4),
    [contacts]
  )

  const rows = due.filter((r) => {
    const s = getReminderDueStatus(r)
    if (filter === "today") return s.dueToday
    if (filter === "overdue") return s.overdue
    return true
  })

  const subtitle = loading
    ? "Pulling together your network at a glance."
    : due.length === 0
      ? "You're all caught up. No follow-ups are due today."
      : `You have ${plural(todayCount, "follow-up")} due today${overdueCount ? ` and ${overdueCount} overdue` : ""}.`

  const draft = (contactId) => openCompose?.(contactId ? { contactId } : null)

  return (
    <>
      <section aria-labelledby="welcome-heading" className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="flex flex-col gap-1.5 max-w-prose">
          <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">{formatToday()}</span>
          <h1 id="welcome-heading" className="font-headline text-display-lg-mobile lg:text-display-lg text-light-on-surface text-balance">
            {firstName ? `${greeting()}, ${firstName}` : greeting()}
          </h1>
          <p className="font-body text-body-lg text-light-on-surface-variant text-pretty">{subtitle}</p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setPage?.("conversations")}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-label transition-colors duration-state-change ease-state-change hover:bg-lavender-soft hover:border-lavender-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2"
          >
            <Icon name="edit_note" size={18} className="text-light-primary" />
            <span className="text-label-lg font-label">Log touchpoint</span>
          </button>
        </div>
      </section>

      {error && <EmptyNote icon="error">{error}</EmptyNote>}

      <section aria-label="Network overview" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 items-stretch">
        {loading ? (
          [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[150px]" />)
        ) : (
          <>
            <KpiCard
              label="Total contacts"
              icon="group"
              value={contacts.length}
              meta={contacts.length ? `${health.pct(health.healthy)}% healthy` : null}
              metaClass="text-success"
              foot={
                contacts.length
                  ? `${health.healthy} healthy • ${neverContacted} not yet contacted`
                  : "Add your first contact to get started"
              }
            />
            <KpiCard
              label="Contacted this month"
              icon="person_check"
              value={contactedThisMonth}
              meta={now.toLocaleDateString(undefined, { month: "short" })}
              foot="Contacts with a touchpoint this month"
            />
            <KpiCard
              label="Recent interactions"
              icon="forum"
              value={recentLogs.length}
              meta="Last 7 days"
              foot={channelBreakdown || "No outreach logged this week"}
            />
            <KpiCard
              label="Follow-ups due"
              icon="schedule"
              value={due.length}
              meta={overdueCount ? `${overdueCount} overdue` : "On track"}
              metaClass={overdueCount ? "text-light-error" : "text-success"}
              foot={`${todayCount} due today`}
            />
          </>
        )}
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        <div className={cx("flex flex-col gap-8", cooling.length > 0 ? "xl:col-span-8" : "xl:col-span-12")}>
          {loading ? (
            <Skeleton className="h-[200px]" />
          ) : (
            <section
              aria-labelledby="health-heading"
              className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 shadow-sm flex flex-col gap-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded bg-success-container text-success flex items-center justify-center shrink-0">
                    <Icon name="favorite" size={18} />
                  </span>
                  <div className="flex flex-col">
                    <h2 id="health-heading" className="font-headline text-headline-sm text-light-on-surface">
                      Relationship health
                    </h2>
                    <span className="text-body-sm font-body text-light-on-surface-variant">
                      Touchpoint cadence across {plural(contacts.length, "contact")}
                    </span>
                  </div>
                </div>
                {contacts.length > 0 && (
                  <div className="flex items-center gap-2">
                    <span className={cx("inline-flex items-center gap-1.5 px-3 py-1 rounded-full tabular-nums", health.tone)}>
                      <span className="text-label-md font-label">
                        {health.score} / 100 • {health.label}
                      </span>
                    </span>
                  </div>
                )}
              </div>
              {contacts.length === 0 ? (
                <EmptyNote icon="group_add">Add contacts to see how your relationships are trending.</EmptyNote>
              ) : (
                <div className="flex flex-col gap-2">
                  <div
                    className="h-3 w-full rounded-full overflow-hidden flex bg-light-surface-container-low"
                    role="img"
                    aria-label={`${health.pct(health.healthy)}% healthy, ${health.pct(health.check)}% needs check-in, ${health.pct(health.cooling)}% cooling`}
                  >
                    <div className="h-full bg-success" style={{ width: `${health.pct(health.healthy)}%` }} />
                    <div className="h-full bg-warning" style={{ width: `${health.pct(health.check)}%` }} />
                    <div className="h-full bg-light-error" style={{ width: `${health.pct(health.cooling)}%` }} />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                    {[
                      ["Healthy", "bg-success", health.healthy, "Contacted in the last 21 days"],
                      ["Needs check-in", "bg-warning", health.check, "22 to 45 days since last touch"],
                      ["Cooling", "bg-light-error", health.cooling, "Over 45 days or never contacted"],
                    ].map(([label, dot, n, note]) => (
                      <div
                        key={label}
                        className="rounded bg-light-surface-container-low/60 border border-light-outline-variant p-3 flex flex-col gap-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-2 min-w-0">
                            <span className={cx("w-2.5 h-2.5 rounded-full shrink-0", dot)} />
                            <span className="text-label-md font-label text-light-on-surface">{label}</span>
                          </span>
                          <span className="text-title-sm font-title text-light-on-surface tabular-nums shrink-0">
                            {n} ({health.pct(n)}%)
                          </span>
                        </div>
                        <span className="text-body-sm font-body text-light-on-surface-variant">{note}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}

          <section aria-labelledby="followups-heading" className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <h2 id="followups-heading" className="font-headline text-headline-sm text-light-on-surface">
                  Follow-ups due
                </h2>
                <span
                  role="status"
                  className="inline-flex items-center justify-center min-w-6 h-6 px-1.5 rounded-full bg-lavender-soft border border-lavender-border text-light-on-secondary-container tabular-nums"
                >
                  <span className="text-label-sm font-label">{due.length}</span>
                </span>
              </div>
              <div className="flex items-center gap-1.5" role="group" aria-label="Filter follow-ups">
                {[
                  ["all", "All"],
                  ["today", "Due today"],
                  ["overdue", "Overdue"],
                ].map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={filter === k}
                    onClick={() => setFilter(k)}
                    className={cx(
                      "px-3 py-1.5 rounded-full border transition-colors duration-state-change",
                      filter === k
                        ? "bg-lavender-soft border-lavender-border text-light-primary"
                        : "bg-light-surface-container-lowest border-light-outline-variant text-light-on-surface-variant hover:bg-lavender-soft/60"
                    )}
                  >
                    <span className="text-label-md font-label">{label}</span>
                  </button>
                ))}
              </div>
            </div>
            {loading ? (
              <Skeleton className="h-[180px]" />
            ) : rows.length === 0 ? (
              <EmptyNote icon="task_alt">
                {filter === "all" ? "Nothing due right now. Nice work staying on top of things." : "Nothing in this view."}
              </EmptyNote>
            ) : (
              <div className="w-full overflow-x-auto rounded-md bg-light-surface-container-lowest border border-light-outline-variant shadow-sm">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-light-outline-variant bg-light-surface-container-low/60">
                      <th scope="col" className="py-3 px-4 text-light-on-surface-variant">
                        <span className="text-label-md font-label">Contact</span>
                      </th>
                      <th scope="col" className="py-3 px-4 text-light-on-surface-variant">
                        <span className="text-label-md font-label">Context</span>
                      </th>
                      <th scope="col" aria-sort="ascending" className="py-3 px-4 text-light-primary">
                        <span className="text-label-md font-label">Due</span>
                      </th>
                      <th scope="col" className="py-3 px-4 text-right text-light-on-surface-variant">
                        <span className="text-label-md font-label">Action</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant">
                    {rows.map((r) => {
                      const c = byName.get(String(r.contactName || "").trim().toLowerCase())
                      const sub = c ? [c.role, c.company].filter(Boolean).join(", ") : ""
                      const overdue = getReminderDueStatus(r).overdue
                      return (
                        <tr key={r.id} className="hover:bg-lavender-soft/30 transition-colors duration-state-change">
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-3">
                              <Avatar name={r.contactName} size={36} />
                              <div className="flex flex-col">
                                {c ? (
                                  <button
                                    type="button"
                                    onClick={() => openContact?.(c.id)}
                                    className="text-left text-title-sm font-title text-light-on-surface hover:text-light-primary hover:underline"
                                  >
                                    {r.contactName}
                                  </button>
                                ) : (
                                  <span className="text-title-sm font-title text-light-on-surface">{r.contactName}</span>
                                )}
                                {sub && <span className="text-body-sm font-body text-light-on-surface-variant">{sub}</span>}
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="text-body-sm font-body text-light-on-surface-variant">
                              {noDash(r.customReason || r.reason)}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span
                              role="status"
                              className={cx(
                                "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full tabular-nums",
                                overdue ? "bg-light-error-container text-light-on-error-container" : "bg-warning-container text-warning"
                              )}
                            >
                              <span className="text-label-sm font-label">
                                {overdue ? `${daysOverdue(r)}d overdue` : "Due today"}
                              </span>
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => draft(c?.id)}
                              className="inline-flex items-center px-3 py-1.5 rounded text-light-primary hover:bg-lavender-soft transition-colors duration-state-change"
                            >
                              <span className="text-label-md font-label">Draft check-in</span>
                            </button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        {!loading && (radarSignals.length > 0 || cooling.length > 0) && (
          <div className="xl:col-span-4 flex flex-col gap-8">
            {radarSignals.length > 0 ? (
              <RadarHomeCard signals={radarSignals} busyId={radar.busyId} onAct={radar.act} setPage={setPage} />
            ) : (
            <section
              aria-labelledby="attention-heading"
              className="rounded-lg bg-lavender-soft/60 border border-lavender-border p-5 flex flex-col gap-4"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Icon name="auto_awesome" size={20} className="text-light-primary" />
                  <h2 id="attention-heading" className="font-headline text-headline-sm text-light-on-surface">
                    Needs attention
                  </h2>
                </div>
                <button type="button" onClick={() => setPage?.("contacts")} className="text-light-primary hover:underline">
                  <span className="text-label-md font-label">View contacts</span>
                </button>
              </div>
              <div className="flex flex-col gap-3">
                {cooling.map(({ c, h }) => (
                  <article
                    key={c.id}
                    className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-4 shadow-sm flex flex-col gap-3"
                  >
                    <header className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => openContact?.(c.id)}
                        className="text-left text-title-sm font-title text-light-on-surface hover:text-light-primary"
                      >
                        {c.name}
                      </button>
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-light-error-container text-light-error shrink-0">
                        <span className="text-label-sm font-label">{h.days == null ? "No touchpoint" : `${h.days}d silent`}</span>
                      </span>
                    </header>
                    <p className="text-body-sm font-body text-light-on-surface-variant text-pretty">
                      <span className="font-medium text-light-primary">Why:</span>{" "}
                      {h.days == null
                        ? "You saved this contact but haven't logged a touchpoint yet."
                        : `Last touch was ${h.days} days ago. A quick check-in keeps the relationship warm.`}
                    </p>
                    <footer className="flex items-center justify-between gap-2 pt-2 border-t border-light-outline-variant">
                      <span className="text-label-sm font-label text-light-on-surface-variant truncate">
                        {[c.role, c.company].filter(Boolean).join(", ")}
                      </span>
                      <button
                        type="button"
                        onClick={() => draft(c.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-light-primary text-light-on-primary hover:bg-light-on-primary-container transition-colors duration-state-change whitespace-nowrap shrink-0"
                      >
                        <span className="text-label-sm font-label">Draft check-in</span>
                      </button>
                    </footer>
                  </article>
                ))}
              </div>
            </section>
            )}
          </div>
        )}
      </div>
    </>
  )
}
