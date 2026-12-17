---
'@chainlink/market-status-adapter': patch
---

Refresh the hard-coded market-session holiday schedules for 2027 and correct the month/day-only
schedules that encoded the 2026 calendar. Validated against the TradingHours export for all ten
static markets.

Bump `@chainlink/external-adapter-framework` to 2.20.1.
