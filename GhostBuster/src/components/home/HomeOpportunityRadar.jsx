import React, { useCallback, useEffect, useState } from "react"
import { api } from "../../api"
import { suggestKitId } from "../../applicationMaterials"
import { readLocalProfile } from "../../profile"

const HOME_LIMIT = 4

export default function HomeOpportunityRadar({ setPage }) {
  const [suggestions, setSuggestions] = useState([])
  const [source, setSource] = useState(null)
  const [warning, setWarning] = useState(null)
  const [loading, setLoading] = useState(false)
  const [addingKey, setAddingKey] = useState(null)
  const [error, setError] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    setWarning(null)
    try {
      const data = await api.suggestApplications()
      setSuggestions(data.suggestions || [])
      setSource(data.source || "ai")
      setWarning(data.warning || null)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function addToPipeline(s) {
    const key = `${s.company}|${s.role}|${s.url}`
    setAddingKey(key)
    setError(null)
    const kits = readLocalProfile().applicationKits || []
    const payload = {
      company: s.company || "",
      role: s.role || "",
      url: s.url || s.urls?.linkedin || "",
      notes: s.why || "",
      status: "todo",
      source: "ai",
    }
    const kitId = suggestKitId(payload.role, kits)
    if (kitId) payload.kitId = kitId
    try {
      await api.createApplication(payload)
      setSuggestions((prev) => prev.filter((x) => x !== s))
    } catch (e) {
      setError(e.message)
    } finally {
      setAddingKey(null)
    }
  }

  const visible = suggestions.slice(0, HOME_LIMIT)

  return (
    <section className="cadence-panel" aria-labelledby="cadence-radar-title">
      <div className="cadence-section-head">
        <div>
          <h2 id="cadence-radar-title" className="cadence-section-title">
            Opportunity Radar
          </h2>
          <p className="cadence-section-sub">Roles aligned with your goals and résumé</p>
        </div>
        <button
          type="button"
          className="cadence-icon-btn"
          aria-label="Refresh opportunities"
          onClick={load}
          disabled={loading}
        >
          <span className="material-symbols-outlined">refresh</span>
        </button>
      </div>

      {source === "ai" && visible.length > 0 && (
        <p className="cadence-radar-disclaimer">
          AI-generated search targets — verify listings yourself before applying.
        </p>
      )}
      {warning && <p className="cadence-radar-disclaimer">{warning}</p>}
      {error && <p className="cadence-form-feedback cadence-form-feedback--error">{error}</p>}

      {loading && visible.length === 0 ? (
        <p className="cadence-radar-empty">Scanning for opportunities…</p>
      ) : visible.length === 0 ? (
        <p className="cadence-radar-empty">
          No opportunities yet. Add career goals or a résumé, then refresh.
        </p>
      ) : (
        <div className="cadence-radar-list">
          {visible.map((s) => {
            const key = `${s.company}|${s.role}|${s.url}`
            const initial = (s.company || s.role || "?").trim().charAt(0).toUpperCase()
            const href = s.urls?.linkedin || s.url
            return (
              <article key={key} className="cadence-radar-card">
                <div className="cadence-radar-card__top">
                  <div className="cadence-radar-avatar" aria-hidden>
                    {initial}
                  </div>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <p className="cadence-radar-role">{s.role || "Role"}</p>
                    <p className="cadence-radar-company">{s.company || "Company"}</p>
                    {s.why ? <p className="cadence-radar-why">{s.why}</p> : null}
                    {s.location ? <span className="cadence-location-chip">{s.location}</span> : null}
                  </div>
                </div>
                <div className="cadence-radar-actions">
                  {href ? (
                    <a className="cadence-btn-ghost" href={href} target="_blank" rel="noreferrer">
                      Search LinkedIn
                    </a>
                  ) : null}
                  <button
                    type="button"
                    className="cadence-btn-primary"
                    disabled={addingKey === key}
                    onClick={() => addToPipeline(s)}
                  >
                    {addingKey === key ? "Adding…" : "Add to pipeline"}
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      )}

      {suggestions.length > HOME_LIMIT && (
        <button type="button" className="cadence-ghost-link" style={{ marginTop: 12 }} onClick={() => setPage("applications")}>
          See all opportunities →
        </button>
      )}
      {!loading && suggestions.length <= HOME_LIMIT && suggestions.length > 0 && (
        <button type="button" className="cadence-ghost-link" style={{ marginTop: 12 }} onClick={() => setPage("applications")}>
          Open applications →
        </button>
      )}
    </section>
  )
}