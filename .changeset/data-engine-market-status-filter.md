---
'@chainlink/data-engine-adapter': minor
---

Add an optional `allowedMarketStatuses` parameter to the `rwa-v8` and `deutscheBoerse-v11` endpoints (and the `getRwaPrice`, `getDeutscheBoersePrice` and `getFeedData` helpers). A report whose market status is not in the list returns a 503 error starting `Market status not allowed`, which includes the report's market status (or its raw numeric value when it has no known name). Names are `unknown`, `closed`, `open` for v8, and `unknown`, `pre_market`, `regular`, `post_market`, `overnight`, `closed` for v11; on standard-hours feeds `regular` is the open session. An empty list is rejected, as is the parameter on `crypto-v3`, `exchangeRate-v7`, `blended` and `twap`, whose reports have no market status.
