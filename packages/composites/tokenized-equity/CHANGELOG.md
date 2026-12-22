# @chainlink/tokenized-equity-adapter

## 2.0.1

### Patch Changes

- Updated dependencies [[`d98abcf`](https://github.com/smartcontractkit/external-adapters-js/commit/d98abcf0fd5a9471de2b529981c7aace218e97d8)]:
  - @chainlink/data-engine-adapter@1.10.0

## 2.0.0

### Major Changes

- [#5675](https://github.com/smartcontractkit/external-adapters-js/pull/5675) [`abd808c`](https://github.com/smartcontractkit/external-adapters-js/commit/abd808cf00e91e1c1b15c52b5861d796fa78c3ee) Thanks [@mxiao-cll](https://github.com/mxiao-cll)! - If you have BASE_RPC_URL set, rename it to BASE_MAINNET_RPC_URL and then add BASE_MAINNET_CHAIN_ID=8453

### Minor Changes

- [#5716](https://github.com/smartcontractkit/external-adapters-js/pull/5716) [`9513bea`](https://github.com/smartcontractkit/external-adapters-js/commit/9513bea1607f856b1f3f8623fd3e07587e75b92d) Thanks [@mxiao-cll](https://github.com/mxiao-cll)! - Support Hanwha Tokenized Equities

## 1.8.1

### Patch Changes

- Updated dependencies [[`53d7a29`](https://github.com/smartcontractkit/external-adapters-js/commit/53d7a299e77544fe442466904b7bdb186837c04e)]:
  - @chainlink/data-engine-adapter@1.9.0

## 1.8.0

### Minor Changes

- [#5607](https://github.com/smartcontractkit/external-adapters-js/pull/5607) [`b751f0c`](https://github.com/smartcontractkit/external-adapters-js/commit/b751f0c577f5e750346779caf92b5faa377a2b1e) Thanks [@kyleburton-cl](https://github.com/kyleburton-cl)! - Add opt-in session-start gating to the 24/7 `issuer-price-247` endpoint (env-gated via `ISSUER_247_SESSION_START_GATING_ENABLED`, default off): reports whose `lastSeenTimestampNs` predates the start of the session their `marketStatus` declares are rejected with 503 `PRE_SESSION(...)`; WEEKEND/closed-span reports gate against the end of the last trading phase before the gap. An open-status report (REGULAR/PRE/POST/OVERNIGHT) is gated only while the market is currently open, so on a day tradinghours marks closed the schedule resolves no session start and gating falls through to the hard-coded fallback (or fails closed when no tier resolves one) rather than anchoring to a session open from up to five days back (a phase without an end counts as not open, so a missing end cannot bypass the guard). Indeterminate sessions (UNKNOWN/unmapped `marketStatus` or an unresolvable session start) fail closed with 503 `Session start unknown` — there is no fail-open toggle (ADR-0007). Also flattens the hard-coded fallback session schedule to a single per-market entry with per-phase end times (24/5 behavior unchanged), parses the tradinghours `market-session` `endTime` passthrough, and routes both gating paths' tradinghours schedule fetches through a shared in-process stale-while-revalidate cache (`TRADINGHOURS_SESSION_CACHE_TTL_MS`, default 60s) whose blocking fetches are deduped per key and, after a failure, suppressed for `TRADINGHOURS_SESSION_CACHE_FAILURE_BACKOFF_MS` (default 5s) so an outage cannot stampede tradinghours or add the fetch timeout to every gated request. A missing or empty `endTime` is treated as "no end" rather than a malformed schedule. See `docs/issuer-247-session-start-gating-tdd.md` and `docs/adr/0007-247-session-start-gating-weekend-and-fail-closed.md`.

### Patch Changes

- [#5607](https://github.com/smartcontractkit/external-adapters-js/pull/5607) [`b751f0c`](https://github.com/smartcontractkit/external-adapters-js/commit/b751f0c577f5e750346779caf92b5faa377a2b1e) Thanks [@kyleburton-cl](https://github.com/kyleburton-cl)! - Alert-facing logging for session-start gating schedule failures (24/5 and 24/7): a distinct error line (`Market schedule undetermined: …`) now discriminates the two no-schedule-tier causes — an invalid market session name (unknown `sessionMarketType`, logged up front since tradinghours cannot resolve the type either) vs. no fallback schedule entry for the market (logged only when the tradinghours fetch also fails or cannot run — a healthy tradinghours is itself a schedule tier, so the line stays quiet during healthy operation) — which previously surfaced only as an unattributed 503 `Session start unknown`. A malformed tradinghours schedule (unparseable phase `time`/`endTime`) is now rejected whole and lands in the existing `TradingHoursEA request failed` line instead of silently propagating NaN timestamps. The 24/7 gate gains the 24/5 fallback-activation warn (fetched schedule has no transition opening the report's session). The `TradingHoursEA request failed` line is now throttled to one per minute per market/type, so a sustained outage stays visible without re-logging on every gated request (the cache's failure backoff suppresses the upstream fetch, not the caller's log). No gating behavior change.

## 1.7.0

### Minor Changes

- [#5584](https://github.com/smartcontractkit/external-adapters-js/pull/5584) [`0ac2d01`](https://github.com/smartcontractkit/external-adapters-js/commit/0ac2d01e03b4c83e11022cc605416e54ee0154d7) Thanks [@mxiao-cll](https://github.com/mxiao-cll)! - Add ea-multiplier endpoint

### Patch Changes

- [#5579](https://github.com/smartcontractkit/external-adapters-js/pull/5579) [`869ef1d`](https://github.com/smartcontractkit/external-adapters-js/commit/869ef1db6c9de17854f503ba7e717cc6c93beb11) Thanks [@mxiao-cll](https://github.com/mxiao-cll)! - Internal refactor: price calculation modules moved from src/transport to src/price; the issuer-price-247 transport renamed to issuerPrice247Transport. Nobehavior change.

- [#5564](https://github.com/smartcontractkit/external-adapters-js/pull/5564) [`40ac475`](https://github.com/smartcontractkit/external-adapters-js/commit/40ac47559cd616421eefd46d005fe92e067afb40) Thanks [@kyleburton-cl](https://github.com/kyleburton-cl)! - Add consumer-side stream freshness (staleness) gating. New optional env config family `DS_VALID_MAX_AGE_SECONDS` (+ `_REGULAR`/`_EXTENDED`/`_OVERNIGHT` overrides); when set, reports older than the threshold are rejected with 503 instead of being published. Disabled by default.

  Also adds pre-open warm-up (session-start) gating behind `SESSION_START_GATING_ENABLED` (default false): when enabled, a report whose `lastSeenTimestampNs` predates the start of the current session (per the tradinghours market-session schedule) is rejected with 503; fails closed when the session start cannot be determined.

- [#5581](https://github.com/smartcontractkit/external-adapters-js/pull/5581) [`3599f9a`](https://github.com/smartcontractkit/external-adapters-js/commit/3599f9a759b98bb6b098792495ddc51214e33b7f) Thanks [@mxiao-cll](https://github.com/mxiao-cll)! - Code refactor

- [#5573](https://github.com/smartcontractkit/external-adapters-js/pull/5573) [`1ccae9a`](https://github.com/smartcontractkit/external-adapters-js/commit/1ccae9a688dbf95d0228a0f4a0289b1b0053bcaf) Thanks [@cl-efornaciari](https://github.com/cl-efornaciari)! - Add ADRs and a glossary documenting the `issuer-price-247` decisions and accepted risks

## 1.6.0

### Minor Changes

- [#5565](https://github.com/smartcontractkit/external-adapters-js/pull/5565) [`5581993`](https://github.com/smartcontractkit/external-adapters-js/commit/5581993c968f8b855f19a2a1bd89edd05990330f) Thanks [@cl-efornaciari](https://github.com/cl-efornaciari)! - Add `issuer-price-247` endpoint that returns a data-engine v11 24/7 feed price, optionally scaled by an issuer-agnostic on-chain multiplier (robinhood, coinbase, xstocks, ondo)

## 1.5.2

### Patch Changes

- Updated dependencies [[`b9e8e9e`](https://github.com/smartcontractkit/external-adapters-js/commit/b9e8e9ed083c7c818936af4181b43b5fc2a91bac), [`de908f6`](https://github.com/smartcontractkit/external-adapters-js/commit/de908f603bde1a454380c873a0b60aff181dcb9f), [`99f2d92`](https://github.com/smartcontractkit/external-adapters-js/commit/99f2d929b645f5d169387846b2b65df172128623)]:
  - @chainlink/data-engine-adapter@1.8.0

## 1.5.1

### Patch Changes

- [#5529](https://github.com/smartcontractkit/external-adapters-js/pull/5529) [`73ecd9f`](https://github.com/smartcontractkit/external-adapters-js/commit/73ecd9fff0f6718f981b188a582ea90fad657cd4) Thanks [@alecgard](https://github.com/alecgard)! - Rebuild on Node 22.23.4 with upgraded ca-certificates

- Updated dependencies [[`73ecd9f`](https://github.com/smartcontractkit/external-adapters-js/commit/73ecd9fff0f6718f981b188a582ea90fad657cd4), [`161a75f`](https://github.com/smartcontractkit/external-adapters-js/commit/161a75f95b40f5c4cc9bb096caea337d54550791), [`15f7777`](https://github.com/smartcontractkit/external-adapters-js/commit/15f77776c9677f64d1b77761c10bb5e2e2b3f140)]:
  - @chainlink/data-engine-adapter@1.7.0

## 1.5.0

### Minor Changes

- [#5390](https://github.com/smartcontractkit/external-adapters-js/pull/5390) [`460a3b1`](https://github.com/smartcontractkit/external-adapters-js/commit/460a3b1dc026b5dc6f2c23f54e6c22ada979f5fe) Thanks [@alejoberardino](https://github.com/alejoberardino)! - Warm up the overnight EMA before the overnight session begins, so the transition into overnight hands off to an already-smoothed price instead of a cold start

### Patch Changes

- [#5390](https://github.com/smartcontractkit/external-adapters-js/pull/5390) [`460a3b1`](https://github.com/smartcontractkit/external-adapters-js/commit/460a3b1dc026b5dc6f2c23f54e6c22ada979f5fe) Thanks [@alejoberardino](https://github.com/alejoberardino)! - Keep Kalman/EMA always fed the true raw price and generalize the raised-cosine transition to decay towards a caller-supplied target (the overnight EMA's price during the overnight session, the raw price otherwise), instead of handing the overnight EMA's price to the filter itself at either the entry or exit of the overnight session

- Updated dependencies [[`460a3b1`](https://github.com/smartcontractkit/external-adapters-js/commit/460a3b1dc026b5dc6f2c23f54e6c22ada979f5fe), [`dbc8666`](https://github.com/smartcontractkit/external-adapters-js/commit/dbc86662c6d03c430920a5e73f18fce2352104d0)]:
  - @chainlink/data-engine-adapter@1.6.3

## 1.4.6

### Patch Changes

- Updated dependencies [[`68d2033`](https://github.com/smartcontractkit/external-adapters-js/commit/68d20339ffa936cbc3a74a28e37c2c6682dea019)]:
  - @chainlink/data-engine-adapter@1.6.2

## 1.4.5

### Patch Changes

- Updated dependencies [[`cea201b`](https://github.com/smartcontractkit/external-adapters-js/commit/cea201bba9c89928d83000f002eadb7f54d58ab1)]:
  - @chainlink/data-engine-adapter@1.6.1

## 1.4.4

### Patch Changes

- Updated dependencies [[`084fc19`](https://github.com/smartcontractkit/external-adapters-js/commit/084fc194cf0b8de3e08deb00c0aa84a9942f2758)]:
  - @chainlink/data-engine-adapter@1.6.0

## 1.4.3

### Patch Changes

- Updated dependencies [[`baeb9d0`](https://github.com/smartcontractkit/external-adapters-js/commit/baeb9d03a5b08470d5bfa772ca87b68744ae2c5e)]:
  - @chainlink/data-engine-adapter@1.5.2

## 1.4.2

### Patch Changes

- Updated dependencies [[`94ba143`](https://github.com/smartcontractkit/external-adapters-js/commit/94ba1431e518ea651ca842196dc850b2a85818ea)]:
  - @chainlink/data-engine-adapter@1.5.1

## 1.4.1

### Patch Changes

- Updated dependencies [[`8ce9820`](https://github.com/smartcontractkit/external-adapters-js/commit/8ce9820f7043b5ea503b7e9dec88c3cc917c05e1)]:
  - @chainlink/data-engine-adapter@1.5.0

## 1.4.0

### Minor Changes

- [#5202](https://github.com/smartcontractkit/external-adapters-js/pull/5202) [`2f1c90f`](https://github.com/smartcontractkit/external-adapters-js/commit/2f1c90ff1006e0d486cc5ed052f1c19bbc3947c2) Thanks [@dskloetc](https://github.com/dskloetc)! - Add coinbase endpoint

## 1.3.0

### Minor Changes

- [#5144](https://github.com/smartcontractkit/external-adapters-js/pull/5144) [`c32bb4a`](https://github.com/smartcontractkit/external-adapters-js/commit/c32bb4acc36b4399ac73a889d3145968e422c084) Thanks [@dskloetc](https://github.com/dskloetc)! - Add xstocks endpoint

## 1.2.0

### Minor Changes

- [#5056](https://github.com/smartcontractkit/external-adapters-js/pull/5056) [`45d465b`](https://github.com/smartcontractkit/external-adapters-js/commit/45d465b17d85e85657638f8c5a8164505b5d2d76) Thanks [@dskloetc](https://github.com/dskloetc)! - Add robinhood endpoint

### Patch Changes

- [#5030](https://github.com/smartcontractkit/external-adapters-js/pull/5030) [`d9b1620`](https://github.com/smartcontractkit/external-adapters-js/commit/d9b1620f9b26ca07ebc38f8d427c42558f200226) Thanks [@dskloetc](https://github.com/dskloetc)! - Bumped framework version

- [#4970](https://github.com/smartcontractkit/external-adapters-js/pull/4970) [`70fbfdb`](https://github.com/smartcontractkit/external-adapters-js/commit/70fbfdb141092faf3d9e04a84b071dc268a26d15) Thanks [@mohamed-mehany](https://github.com/mohamed-mehany)! - Add generic getFeedData function that auto-detects report version from feedId and routes to the correct endpoint, enabling V11 support in glv-token and gmx-tokens adapters

- Updated dependencies [[`d9b1620`](https://github.com/smartcontractkit/external-adapters-js/commit/d9b1620f9b26ca07ebc38f8d427c42558f200226), [`70fbfdb`](https://github.com/smartcontractkit/external-adapters-js/commit/70fbfdb141092faf3d9e04a84b071dc268a26d15)]:
  - @chainlink/data-engine-adapter@1.4.0

## 1.1.2

### Patch Changes

- [#4932](https://github.com/smartcontractkit/external-adapters-js/pull/4932) [`0a9e8ba`](https://github.com/smartcontractkit/external-adapters-js/commit/0a9e8baf6071ec879815260f8f6b7f9563a44f6d) Thanks [@mxiao-cll](https://github.com/mxiao-cll)! - Code refactoring

## 1.1.1

### Patch Changes

- [#4924](https://github.com/smartcontractkit/external-adapters-js/pull/4924) [`b98ee45`](https://github.com/smartcontractkit/external-adapters-js/commit/b98ee45b89ef4634fbb207d9d46bd2eda27957e0) Thanks [@mxiao-cll](https://github.com/mxiao-cll)! - Allow no smoothing as well as only 1 streams

## 1.1.0

### Minor Changes

- [#4792](https://github.com/smartcontractkit/external-adapters-js/pull/4792) [`8868570`](https://github.com/smartcontractkit/external-adapters-js/commit/88685702290479905d3daa3e77bd6b1e326e1923) Thanks [@mxiao-cll](https://github.com/mxiao-cll)! - Include overnightStreamMaxAgeInSeconds

### Patch Changes

- Updated dependencies [[`8896a3e`](https://github.com/smartcontractkit/external-adapters-js/commit/8896a3ee432046f1ea6c0266d54a280c4b89cf12), [`d1e26b8`](https://github.com/smartcontractkit/external-adapters-js/commit/d1e26b8437792b971b905746fe74b3ad0e2fe6cb)]:
  - @chainlink/data-engine-adapter@1.3.0

## 1.0.1

### Patch Changes

- [#4622](https://github.com/smartcontractkit/external-adapters-js/pull/4622) [`8488e03`](https://github.com/smartcontractkit/external-adapters-js/commit/8488e033e8783383b0a25d440b89b6e5d6d470b4) Thanks [@johnnymugs](https://github.com/johnnymugs)! - Bumped framework version

- Updated dependencies [[`8488e03`](https://github.com/smartcontractkit/external-adapters-js/commit/8488e033e8783383b0a25d440b89b6e5d6d470b4), [`6849d0b`](https://github.com/smartcontractkit/external-adapters-js/commit/6849d0b0d6f6a1292c60ca0890467dd0c8279a23)]:
  - @chainlink/data-engine-adapter@1.2.0

## 1.0.0

### Major Changes

- [#4646](https://github.com/smartcontractkit/external-adapters-js/pull/4646) [`ecc486a`](https://github.com/smartcontractkit/external-adapters-js/commit/ecc486a6b325d24cbbf0836dc0209c5190fe9943) Thanks [@mxiao-cll](https://github.com/mxiao-cll)! - Init

### Patch Changes

- [#4667](https://github.com/smartcontractkit/external-adapters-js/pull/4667) [`e8dbbd4`](https://github.com/smartcontractkit/external-adapters-js/commit/e8dbbd4e938f7babd492281af6919a37ae77fd51) Thanks [@mxiao-cll](https://github.com/mxiao-cll)! - New endpoint

- [#4655](https://github.com/smartcontractkit/external-adapters-js/pull/4655) [`d081075`](https://github.com/smartcontractkit/external-adapters-js/commit/d08107501164e19165174ea2394324ae7b01e7d4) Thanks [@mxiao-cll](https://github.com/mxiao-cll)! - Code refactor

- [#4651](https://github.com/smartcontractkit/external-adapters-js/pull/4651) [`99dd03d`](https://github.com/smartcontractkit/external-adapters-js/commit/99dd03d6583b507e66f6069da81c4d54e12dacfa) Thanks [@mxiao-cll](https://github.com/mxiao-cll)! - Code re-factor

- [#4656](https://github.com/smartcontractkit/external-adapters-js/pull/4656) [`9b3393f`](https://github.com/smartcontractkit/external-adapters-js/commit/9b3393f454a1d72d8c3aa6c73ef0b4001962f0e9) Thanks [@mxiao-cll](https://github.com/mxiao-cll)! - Code refactor

- [#4598](https://github.com/smartcontractkit/external-adapters-js/pull/4598) [`14788ce`](https://github.com/smartcontractkit/external-adapters-js/commit/14788cecd69a8655f95b1af159fcbfae2d30b9fc) Thanks [@Fletch153](https://github.com/Fletch153)! - Bumped framework version

- Updated dependencies [[`14788ce`](https://github.com/smartcontractkit/external-adapters-js/commit/14788cecd69a8655f95b1af159fcbfae2d30b9fc)]:
  - @chainlink/data-engine-adapter@1.1.2
