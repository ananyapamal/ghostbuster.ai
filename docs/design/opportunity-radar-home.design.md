# Opportunity Radar — home sidebar widget

Reference: user screenshot (Dec 2025). Implemented in `RadarHomeCard` on `HomePage`.

## Container

- Rounded panel, lavender wash (`bg-lavender-soft/60`), lavender border, padding ~20px.
- Header row: sparkle icon + title **Opportunity Radar**; link **Explore all** → full Radar page.

## Signal cards (max 3 on home)

White card, border, shadow, rounded ~12px, vertical stack.

| Region | Spec |
|--------|------|
| Title row | Bold title left; pill badge right (`Warm path`, `High match`, `Timing`) |
| Badge colors | High match → green container; others → lavender soft + border |
| Body | **Why:** (primary, medium) + gray explanation |
| Divider | Top border on footer |
| Footer left | `Via {contact}` or `Direct • {contact}` |
| Footer right | Ghost **Dismiss** + primary **Approve intro** / **Approve fit** / **Approve outreach** |

## Empty / loading

- Loading: single line “Loading opportunities…”
- Empty: prompt to use **Explore all** to refresh.