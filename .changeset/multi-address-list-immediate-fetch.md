---
'@chainlink/multi-address-list-adapter': patch
---

Fetch missing cache entries immediately on startup or new subscriptions, cancel retry timers for removed subscriptions, deduplicate in-flight executions, and write a 502 error response when retries are exhausted.
