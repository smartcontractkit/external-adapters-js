---
'@chainlink/ice-adapter': patch
---

Keep websocket subscriptions alive at least as long as cached prices, catch async listener errors, and ignore non-finite or out-of-order price updates.
