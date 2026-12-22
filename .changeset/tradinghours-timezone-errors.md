---
'@chainlink/tradinghours-adapter': patch
---

Validate market-session timezones as IANA identifiers, avoid leaking request params into provider query strings, and return 502 responses when market status data is missing.
