---
'@chainlink/tokenized-equity-adapter': minor
---

Make session-start gating unconditional. The `SESSION_START_GATING_ENABLED` (24/5 price endpoint) and `ISSUER_247_SESSION_START_GATING_ENABLED` (24/7 `issuer-price-247` endpoint) env vars are removed; gating is now always on and cannot be disabled. A request carrying `sessionMarket`/`sessionMarketType` is gated; requests without market identity (e.g. the `smoother: 'none'` feeds) still pass through ungated. This removes the NOP rollout step required to turn gating on.

Deploy order: the tradinghours release carrying the `endTime` passthrough must be live before this image. Because 24/7 gating is always on and fails closed, a tokenized-equity image against a pre-`endTime` tradinghours returns 503 `Session start unknown` on WEEKEND reports.
