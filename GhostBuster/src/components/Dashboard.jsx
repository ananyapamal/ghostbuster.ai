import React, { useState, useEffect, useMemo } from "react"
import { api } from "../api"
import { isReminderOverdue, summarizePendingReminders } from "../reminderUtils"
import { PageShell } from "../layout"
import { useMotivationalGreeting } from "../greeting"

import { readLocalProfile, saveLocalProfile } from "../profile"
import { buildSortedReminderFeed } from "../autoReminders"
import { buildHomeActivityFeed } from "../homeActivityFeed"
import HomeFollowUpsTable from "./home/HomeFollowUpsTable"
import HomeQuickAddContact from "./home/HomeQuickAddContact"
import HomeRecentActivity from "./home/HomeRecentActivity"
import HomeOpportunityRadar from "./home/HomeOpportunityRadar"

const LS_LOGS = "gb_outreach_logs"
const LS_UPDATES = "gb_resume_updates"
const LS_APPLICATIONS = "gb_applications"

function parseDay(iso) {
  const t = new Date(iso).getTime()
  return Number.isNaN(t) ? 0 : t
}

function isWithinDays(ms, days) {
  if (!ms) return false
  return Date.now() - ms <= days * 24 * 60 * 60 * 1000
}

function contactAddedMs(contact) {
  const idT = Number(contact.id) || 0
  if (idT > 1e12) return idT
  return 0
}

const WEEKLY_OUTREACH_GOAL = 15

export default function Dashboard({ setPage, onComposeContact }) {
  const greeting = useMotivationalGreeting()
  const [contacts, setContacts] = useState([])
  const [reminders, setReminders] = useState([])
  const [outreachLogs, setOutreachLogs] = useState([])
  const [resumeUpdates, setResumeUpdates] = useState([])
  const [applications, setApplications] = useState([])
  const [lastResumeUpdate, setLastResumeUpdate] = useState(() => readLocalProfile().lastResumeUpdate || "")
  const [dataTick, setDataTick] = useState(0)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const { profile } = await api.getProfile()
        if (!cancelled && profile) {
          saveLocalProfile(profile)
          if (profile.lastResumeUpdate) setLastResumeUpdate(profile.lastResumeUpdate)
        }
      } catch {
        /* use local profile from initial state */
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const [cRes, rRes, logRes, upRes, appRes] = await Promise.all([
          api.getContacts(),
          api.getReminders(),
          api.getOutreachLogs(),
          api.getResumeUpdates(),
          api.getApplications(),
        ])
        if (!cancelled) {
          setContacts(cRes.contacts || [])
          setReminders(rRes.reminders || [])
          setOutreachLogs(logRes.logs || [])
          setResumeUpdates(upRes.updates || [])
          setApplications(appRes.applications || [])
        }
      } catch {
        if (!cancelled) {
          setContacts(JSON.parse(localStorage.getItem("gb_contacts") || "[]"))
          setReminders(JSON.parse(localStorage.getItem("gb_reminders") || "[]"))
          setOutreachLogs(JSON.parse(localStorage.getItem(LS_LOGS) || "[]"))
          setResumeUpdates(JSON.parse(localStorage.getItem(LS_UPDATES) || "[]"))
          setApplications(JSON.parse(localStorage.getItem(LS_APPLICATIONS) || "[]"))
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [dataTick])

  function refreshDashboardData() {
    setDataTick((n) => n + 1)
  }

  function handleCompose(contact) {
    if (onComposeContact && contact?.id != null) {
      onComposeContact(contact)
      return
    }
    setPage("compose")
  }

  const reminderFeed = useMemo(
    () =>
      buildSortedReminderFeed({
        savedReminders: reminders,
        contacts,
        outreachLogs,
        lastResumeUpdate,
      }),
    [reminders, contacts, outreachLogs, lastResumeUpdate]
  )

  const dueReminders = reminderFeed.filter((r) => !r.done)
  const overdueReminders = reminderFeed.filter((r) => isReminderOverdue(r))
  const reminderSummary = summarizePendingReminders(reminderFeed)

  const contactsThisWeek = contacts.filter((c) => isWithinDays(contactAddedMs(c), 7)).length
  const companiesSet = [...new Set(contacts.map((c) => c.company).filter(Boolean))]
  const companiesThisWeek = contacts.filter(
    (c) => c.company?.trim() && isWithinDays(contactAddedMs(c), 7)
  ).length
  const weeklyOutreachCount = contacts.filter((c) => {
    if (!c.lastContacted) return false
    return isWithinDays(parseDay(c.lastContacted), 7)
  }).length

  const weekLogs = outreachLogs.filter((log) => isWithinDays(parseDay(log.contactedAt) || Number(log.id), 7))
  const outreachBuckets = {
    cold: weekLogs.filter((l) => l.channel === "Email" || l.channel === "LinkedIn").length,
    followups: weekLogs.filter((l) => l.channel === "Call" || l.channel === "In-person").length,
    referral: weekLogs.filter((l) => l.channel === "Other").length,
  }
  const weeklyLogTotal = weekLogs.length || weeklyOutreachCount

  const stats = [
    {
      label: "Contacts in your network",
      value: contacts.length,
      trend: contactsThisWeek > 0 ? `+${contactsThisWeek} added this week` : null,
      tag: contacts.length > 0 ? "Active" : null,
      icon: "contacts",
      color: "var(--gb-accent)",
      page: "contacts",
    },
    {
      label: "Items in your reminder feed",
      value: dueReminders.length,
      trend: overdueReminders.length > 0 ? `${overdueReminders.length} overdue` : reminderSummary.today > 0 ? `${reminderSummary.today} due today` : null,
      tag: reminderSummary.attention > 0 ? "Urgent" : null,
      icon: "reminders",
      color: overdueReminders.length > 0 ? "var(--gb-danger)" : "var(--gb-warning)",
      page: "notifications",
    },
    {
      label: "Companies you're tracking",
      value: companiesSet.length,
      trend: companiesThisWeek > 0 ? `${companiesThisWeek} new this week` : null,
      icon: "companies",
      color: "var(--gb-text-secondary)",
    },
    {
      label: "Outreach touches logged this week",
      value: weeklyLogTotal,
      trend: `Weekly goal: ${WEEKLY_OUTREACH_GOAL}`,
      icon: "outreach",
      color: "var(--gb-accent-muted)",
      page: "tracker",
    },
  ]

  const activityFeed = useMemo(
    () =>
      buildHomeActivityFeed({
        contacts,
        applications,
        outreachLogs,
        resumeUpdates,
        reminders,
      }),
    [contacts, applications, outreachLogs, resumeUpdates, reminders]
  )

  const profileName = readLocalProfile().name?.trim() || readLocalProfile().displayName?.trim()

  return (
    <PageShell className="gb-dashboard gb-dashboard--cadence">
      <header className="cadence-greeting">
        <h1>{profileName ? `${greeting}, ${profileName.split(/\s+/)[0]}` : greeting}</h1>
        <p>Your home for follow-ups, opportunities, and staying in touch.</p>
      </header>

      <div className="cadence-kpi-grid" role="list">
        {stats.map((s) => {
          const labelShort = s.label.replace(/^Items in your /i, "").replace(/^Contacts in your /i, "Contacts · ")
          if (s.page) {
            return (
              <button
                key={s.label}
                type="button"
                className="cadence-kpi"
                onClick={() => setPage(s.page)}
                aria-label={`${s.label}: ${s.value}`}
              >
                <div className="cadence-kpi__value">{s.value}</div>
                <p className="cadence-kpi__label">{labelShort}</p>
              </button>
            )
          }
          return (
            <div key={s.label} className="cadence-kpi" role="listitem">
              <div className="cadence-kpi__value">{s.value}</div>
              <p className="cadence-kpi__label">{labelShort}</p>
            </div>
          )
        })}
      </div>

      <div className="cadence-home-grid cadence-home-grid--primary">
        <HomeFollowUpsTable
          contacts={contacts}
          reminders={reminders}
          onCompose={handleCompose}
          setPage={setPage}
        />
        <HomeQuickAddContact onContactAdded={refreshDashboardData} />
      </div>

      <div className="cadence-home-grid cadence-home-grid--secondary" style={{ marginTop: 20 }}>
        <HomeRecentActivity items={activityFeed} setPage={setPage} />
        <HomeOpportunityRadar setPage={setPage} />
      </div>
    </PageShell>
  )
}
