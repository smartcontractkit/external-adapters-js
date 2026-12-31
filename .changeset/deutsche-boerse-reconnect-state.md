---
'@chainlink/deutsche-boerse-adapter': patch
---

Ignore close events from replaced websocket connections, always subscribe on a new connection, derive liveness from received activity, await TTL updates, and process every message in multi-message frames.
