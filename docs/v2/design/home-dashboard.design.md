# Home dashboard — Cadence (design spec)

Reference for `GhostBuster.aiversion2` Home. Layout matches the Figma / HTML export the team shared.

## Page structure (top → bottom)

1. **Greeting header** — display name + one-line lede (no cinematic hero).
2. **KPI row** — four metrics (contacts, reminder feed, companies, weekly outreach).
3. **Primary row** — `2fr` follow-ups table · `minmax(300px, 1fr)` quick add contact.
4. **Secondary row** — `1fr` recent activity · `1fr` opportunity radar.

## Follow-ups

- Section title: **Follow-ups**
- Subtitle: *Who needs your attention this week*
- Table columns: **Contact** | **Company** | **Due** | **Status** | **Action**
- Rows from pending reminders (overdue first) + contacts with warmth **Check in** / **Overdue** (no duplicate names).
- Status pill colors: overdue (danger), due today (warning), warm (accent).
- Action: ghost **Message** → opens Compose for that contact.

## Recent activity

- Section title: **Recent activity** · ghost link **View all** → Notifications.
- Vertical list, newest first (max 5 on home, expand in card optional).
- Row: 36px rounded icon tile (kind color) · title (14px semibold) · detail (13px muted, 1 line) · relative time (12px, right).
- Kinds: contact added, application, outreach, résumé update, reminder set/completed.
- Empty: *No activity yet — add a contact or log outreach.*

## Opportunity Radar

- Header: **Opportunity Radar** + subtitle *Roles aligned with your goals and résumé* + icon **Refresh** (outlined, top-right).
- Loads suggestions on mount; refresh re-runs AI suggest API.
- Each **opportunity card**:
  - 40×40 rounded-lg avatar tile with company initial on `--cadence-lavender`
  - **Role** (15px semibold), **Company** (13px muted)
  - **Why** (13px, max 2 lines)
  - Location chip (12px, bordered)
  - Footer: text link **Search LinkedIn** + primary **Add to pipeline**
- Max **4** cards on home; link **See all opportunities** → Applications.
- AI disclaimer line under header when source is AI.

## Quick add contact

- Card on `--cadence-surface`, 1px `--cadence-border`, 12px radius.
- Title: **Quick add contact** · subtitle *Capture someone new in seconds*
- Fields (design order):
  1. Full name (full width, required)
  2. Company | Role (two columns)
  3. How you met (full width, maps to notes)
- Primary button full width: **Add contact**
- On success: clear form, toast-style inline success, parent refreshes contacts + activity.

## Tokens

| Token | Value |
|--------|--------|
| `--cadence-bg` | `#faf9f6` |
| `--cadence-surface` | `#ffffff` |
| `--cadence-text` | `#161b2e` |
| `--cadence-muted` | `#4b5268` |
| `--cadence-primary` | `#3d35b5` |
| `--cadence-lavender` | `#f2efff` |
| `--cadence-border` | `#e2dfd7` |

Fonts: **Instrument Sans** (UI), **Wix Madefor Display** (section titles). Icons: **Material Symbols Outlined**.