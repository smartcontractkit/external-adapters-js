---
'@chainlink/canton-functions-adapter': patch
---

Include the full query or exercise payload in the requester coalescing key so concurrent distinct requests do not share a response.
