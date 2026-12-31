---
'@chainlink/frxeth-exchange-rate-adapter': patch
---

Reuse the RPC provider, catch provider errors into 502 cache entries, await cache writes, and always sleep after background execution.
