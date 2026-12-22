---
'@chainlink/glv-token-adapter': patch
---

Catch periodic metadata refresh errors, unref the refresh interval, and share in-flight metadata refreshes across concurrent cache misses.
