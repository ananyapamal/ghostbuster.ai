import React, { useState, useMemo } from "react"
import ViewMoreButton from "../ViewMoreButton"
import { previewHiddenCount, previewSlice } from "../../listPreview"
import { formatActivityTime } from "../../formatters"

export default function HomeRecentActivity({ items, setPage }) {
  const [showAll, setShowAll] = useState(false)
  const visible = useMemo(() => previewSlice(items, showAll), [items, showAll])
  const hiddenCount = previewHiddenCount(items, showAll)

  return (
    <section className="cadence-panel" aria-labelledby="cadence-activity-title">
      <div className="cadence-section-head">
        <div>
          <h2 id="cadence-activity-title" className="cadence-section-title">
            Recent activity
          </h2>
          <p className="cadence-section-sub">Latest updates across your network</p>
        </div>
        <button type="button" className="cadence-ghost-link" onClick={() => setPage("notifications")}>
          View all
        </button>
      </div>

      {items.length === 0 ? (
        <p className="cadence-table-msg">No activity yet — add a contact or log outreach.</p>
      ) : (
        <>
          <ul className="cadence-activity-list">
            {visible.map((item) => (
              <li key={item.id}>
                <button type="button" className="cadence-activity-item" onClick={() => setPage(item.page)}>
                  <span
                    className="cadence-activity-icon"
                    style={{ background: `color-mix(in srgb, ${item.accent} 18%, white)` }}
                    aria-hidden
                  >
                    <span className="material-symbols-outlined" style={{ color: item.accent }}>
                      {item.icon}
                    </span>
                  </span>
                  <span className="cadence-activity-copy">
                    <span className="cadence-activity-title">{item.title}</span>
                    {item.detail ? <span className="cadence-activity-detail">{item.detail}</span> : null}
                  </span>
                  <span className="cadence-activity-time">{formatActivityTime(item.ts)}</span>
                </button>
              </li>
            ))}
          </ul>
          <ViewMoreButton
            hiddenCount={hiddenCount}
            showAll={showAll}
            onToggle={() => setShowAll((v) => !v)}
            singular="activity item"
            plural="activity items"
            style={{ marginTop: 4 }}
          />
        </>
      )}
    </section>
  )
}