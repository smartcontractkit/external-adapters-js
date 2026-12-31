---
'@chainlink/superstate-adapter': patch
---

Catch failed retry executions, deduplicate retry timers per request, avoid scheduling retries from transactions NAV lookups, and prune stale tracked funds.
