# @chainlink/data-engine-adapter

## 1.10.0

### Minor Changes

- [#5690](https://github.com/smartcontractkit/external-adapters-js/pull/5690) [`d98abcf`](https://github.com/smartcontractkit/external-adapters-js/commit/d98abcf0fd5a9471de2b529981c7aace218e97d8) Thanks [@calvwang9](https://github.com/calvwang9)! - Add support for the Data Engine `compute` endpoint

## 1.9.0

### Minor Changes

- [#5664](https://github.com/smartcontractkit/external-adapters-js/pull/5664) [`53d7a29`](https://github.com/smartcontractkit/external-adapters-js/commit/53d7a299e77544fe442466904b7bdb186837c04e) Thanks [@alecgard](https://github.com/alecgard)! - Add an optional `allowedMarketStatuses` parameter to the `rwa-v8` and `deutscheBoerse-v11` endpoints (and the `getRwaPrice`, `getDeutscheBoersePrice` and `getFeedData` helpers). A report whose market status is not in the list returns a 503 error starting `Market status not allowed`, which includes the report's market status (or its raw numeric value when it has no known name). Names are `unknown`, `closed`, `open` for v8, and `unknown`, `pre_market`, `regular`, `post_market`, `overnight`, `closed` for v11; on standard-hours feeds `regular` is the open session. An empty list is rejected, as is the parameter on `crypto-v3`, `exchangeRate-v7`, `blended` and `twap`, whose reports have no market status.

## 1.8.0

### Minor Changes

- [#5542](https://github.com/smartcontractkit/external-adapters-js/pull/5542) [`de908f6`](https://github.com/smartcontractkit/external-adapters-js/commit/de908f603bde1a454380c873a0b60aff181dcb9f) Thanks [@akuzni2](https://github.com/akuzni2)! - Add the optional `stitching.params.emaHalfLifeSeconds` input to the blended endpoint, forwarded to the Data Engine for the adaptive mode's overnight EMA

### Patch Changes

- [#5556](https://github.com/smartcontractkit/external-adapters-js/pull/5556) [`b9e8e9e`](https://github.com/smartcontractkit/external-adapters-js/commit/b9e8e9ed083c7c818936af4181b43b5fc2a91bac) Thanks [@mohamed-mehany](https://github.com/mohamed-mehany)! - Raise the default rate limit tier from 200 to 300 req/s to cover the additional 24/7 lending streams.

- [#5559](https://github.com/smartcontractkit/external-adapters-js/pull/5559) [`99f2d92`](https://github.com/smartcontractkit/external-adapters-js/commit/99f2d929b645f5d169387846b2b65df172128623) Thanks [@mohamed-mehany](https://github.com/mohamed-mehany)! - Declare the `referenceBid`, `referenceAsk` and `referenceMid` blended response fields, and stop requiring or forwarding the debug-only `metadata` group.

## 1.7.0

### Minor Changes

- [#5525](https://github.com/smartcontractkit/external-adapters-js/pull/5525) [`161a75f`](https://github.com/smartcontractkit/external-adapters-js/commit/161a75f95b40f5c4cc9bb096caea337d54550791) Thanks [@mohamed-mehany](https://github.com/mohamed-mehany)! - Add optional `indicator` and `stitching` params to the `blended` endpoint and expose the stitched bid/ask/mid and underlying fields; add `v3`, `v7`, `v8` and `v11` aliases to the report version endpoints.

- [#5515](https://github.com/smartcontractkit/external-adapters-js/pull/5515) [`15f7777`](https://github.com/smartcontractkit/external-adapters-js/commit/15f77776c9677f64d1b77761c10bb5e2e2b3f140) Thanks [@alecgard](https://github.com/alecgard)! - Proxy JS adapter debug endpoints (e.g. /debug/settings/raw) through the streams adapter

### Patch Changes

- [#5529](https://github.com/smartcontractkit/external-adapters-js/pull/5529) [`73ecd9f`](https://github.com/smartcontractkit/external-adapters-js/commit/73ecd9fff0f6718f981b188a582ea90fad657cd4) Thanks [@alecgard](https://github.com/alecgard)! - Rebuild on Node 22.23.4 with upgraded ca-certificates

## 1.6.3

### Patch Changes

- [#5390](https://github.com/smartcontractkit/external-adapters-js/pull/5390) [`460a3b1`](https://github.com/smartcontractkit/external-adapters-js/commit/460a3b1dc026b5dc6f2c23f54e6c22ada979f5fe) Thanks [@alejoberardino](https://github.com/alejoberardino)! - Bump framework version

- [#4942](https://github.com/smartcontractkit/external-adapters-js/pull/4942) [`dbc8666`](https://github.com/smartcontractkit/external-adapters-js/commit/dbc86662c6d03c430920a5e73f18fce2352104d0) Thanks [@renovate](https://github.com/apps/renovate)! - Convert bidVolume and askVolume back to number to satisfy the existing EA API as well as the new data-streams-sdk.

## 1.6.2

### Patch Changes

- [#5460](https://github.com/smartcontractkit/external-adapters-js/pull/5460) [`68d2033`](https://github.com/smartcontractkit/external-adapters-js/commit/68d20339ffa936cbc3a74a28e37c2c6682dea019) Thanks [@denis-chernov-smartcontract](https://github.com/denis-chernov-smartcontract)! - Add adapterVersion and proto to observation meta

## 1.6.1

### Patch Changes

- [#5450](https://github.com/smartcontractkit/external-adapters-js/pull/5450) [`cea201b`](https://github.com/smartcontractkit/external-adapters-js/commit/cea201bba9c89928d83000f002eadb7f54d58ab1) Thanks [@denis-chernov-smartcontract](https://github.com/denis-chernov-smartcontract)! - fix for gRPC edge case

## 1.6.0

### Minor Changes

- [#5389](https://github.com/smartcontractkit/external-adapters-js/pull/5389) [`084fc19`](https://github.com/smartcontractkit/external-adapters-js/commit/084fc194cf0b8de3e08deb00c0aa84a9942f2758) Thanks [@mohamed-mehany](https://github.com/mohamed-mehany)! - Add the blended endpoint. Onboards the Data Engine `POST /api/v1/blended` endpoint, which routes between a market's session feeds (open/closed, or open/closed/overnight/extended) on a server-side market calendar. Supports `resultPath` (defaults to `indicatorPrice`) and `decimals` for result extraction and scaling. Also raises the default rate limit tier to 200 req/s.

## 1.5.2

### Patch Changes

- [#5359](https://github.com/smartcontractkit/external-adapters-js/pull/5359) [`baeb9d0`](https://github.com/smartcontractkit/external-adapters-js/commit/baeb9d03a5b08470d5bfa772ca87b68744ae2c5e) Thanks [@denis-chernov-smartcontract](https://github.com/denis-chernov-smartcontract)! - gRPC subscription snapshot fix

## 1.5.1

### Patch Changes

- [#5321](https://github.com/smartcontractkit/external-adapters-js/pull/5321) [`94ba143`](https://github.com/smartcontractkit/external-adapters-js/commit/94ba1431e518ea651ca842196dc850b2a85818ea) Thanks [@JoshC2k](https://github.com/JoshC2k)! - GRPC Transport Support

## 1.5.0

### Minor Changes

- [#5200](https://github.com/smartcontractkit/external-adapters-js/pull/5200) [`8ce9820`](https://github.com/smartcontractkit/external-adapters-js/commit/8ce9820f7043b5ea503b7e9dec88c3cc917c05e1) Thanks [@cl-mayowa](https://github.com/cl-mayowa)! - add twap endpoint support for data engine

## 1.4.0

### Minor Changes

- [#4970](https://github.com/smartcontractkit/external-adapters-js/pull/4970) [`70fbfdb`](https://github.com/smartcontractkit/external-adapters-js/commit/70fbfdb141092faf3d9e04a84b071dc268a26d15) Thanks [@mohamed-mehany](https://github.com/mohamed-mehany)! - Add generic getFeedData function that auto-detects report version from feedId and routes to the correct endpoint, enabling V11 support in glv-token and gmx-tokens adapters

### Patch Changes

- [#5030](https://github.com/smartcontractkit/external-adapters-js/pull/5030) [`d9b1620`](https://github.com/smartcontractkit/external-adapters-js/commit/d9b1620f9b26ca07ebc38f8d427c42558f200226) Thanks [@dskloetc](https://github.com/dskloetc)! - Bumped framework version

## 1.3.0

### Minor Changes

- [#4788](https://github.com/smartcontractkit/external-adapters-js/pull/4788) [`8896a3e`](https://github.com/smartcontractkit/external-adapters-js/commit/8896a3ee432046f1ea6c0266d54a280c4b89cf12) Thanks [@mxiao-cll](https://github.com/mxiao-cll)! - Add report age limit protection

- [#4770](https://github.com/smartcontractkit/external-adapters-js/pull/4770) [`d1e26b8`](https://github.com/smartcontractkit/external-adapters-js/commit/d1e26b8437792b971b905746fe74b3ad0e2fe6cb) Thanks [@mmcallister-cll](https://github.com/mmcallister-cll)! - Add v7 endpoint support

## 1.2.0

### Minor Changes

- [#4736](https://github.com/smartcontractkit/external-adapters-js/pull/4736) [`6849d0b`](https://github.com/smartcontractkit/external-adapters-js/commit/6849d0b0d6f6a1292c60ca0890467dd0c8279a23) Thanks [@mohamed-mehany](https://github.com/mohamed-mehany)! - Add result selection via resultPath and decimal scaling via decimals params to data-engine WS transports.

### Patch Changes

- [#4622](https://github.com/smartcontractkit/external-adapters-js/pull/4622) [`8488e03`](https://github.com/smartcontractkit/external-adapters-js/commit/8488e033e8783383b0a25d440b89b6e5d6d470b4) Thanks [@johnnymugs](https://github.com/johnnymugs)! - Bumped framework version

## 1.1.2

### Patch Changes

- [#4598](https://github.com/smartcontractkit/external-adapters-js/pull/4598) [`14788ce`](https://github.com/smartcontractkit/external-adapters-js/commit/14788cecd69a8655f95b1af159fcbfae2d30b9fc) Thanks [@Fletch153](https://github.com/Fletch153)! - Bumped framework version

## 1.1.1

### Patch Changes

- [#4379](https://github.com/smartcontractkit/external-adapters-js/pull/4379) [`06afaab`](https://github.com/smartcontractkit/external-adapters-js/commit/06afaab4529058375b99f5db953b05336f182b5a) Thanks [@mxiao-cll](https://github.com/mxiao-cll)! - Bump framework

- [#4377](https://github.com/smartcontractkit/external-adapters-js/pull/4377) [`611a336`](https://github.com/smartcontractkit/external-adapters-js/commit/611a33634f9e8126de3de0b8fccf8e35966e8794) Thanks [@mxiao-cll](https://github.com/mxiao-cll)! - Export helper method

## 1.1.0

### Minor Changes

- [#4307](https://github.com/smartcontractkit/external-adapters-js/pull/4307) [`4e7dfc0`](https://github.com/smartcontractkit/external-adapters-js/commit/4e7dfc0e62554c31de9f458600fde2fd78673141) Thanks [@mxiao-cll](https://github.com/mxiao-cll)! - Add v11 schema

## 1.0.4

### Patch Changes

- [#4140](https://github.com/smartcontractkit/external-adapters-js/pull/4140) [`1f72e12`](https://github.com/smartcontractkit/external-adapters-js/commit/1f72e127a3d2d599e5b2b7fe41b54edb8a27ebe7) Thanks [@mxiao-cll](https://github.com/mxiao-cll)! - Bug fix

## 1.0.3

### Patch Changes

- [#4131](https://github.com/smartcontractkit/external-adapters-js/pull/4131) [`4c94fd9`](https://github.com/smartcontractkit/external-adapters-js/commit/4c94fd916bd8b57898ae61cde0888a09fc543a6e) Thanks [@mxiao-cll](https://github.com/mxiao-cll)! - Bumped framework version to fix a websocket connection issue

## 1.0.2

### Patch Changes

- [#4118](https://github.com/smartcontractkit/external-adapters-js/pull/4118) [`1136034`](https://github.com/smartcontractkit/external-adapters-js/commit/113603435a15a9f760ba1d16c4d70822dc358b75) Thanks [@mxiao-cll](https://github.com/mxiao-cll)! - Bumped framework version

## 1.0.1

### Patch Changes

- [#4090](https://github.com/smartcontractkit/external-adapters-js/pull/4090) [`3ffb584`](https://github.com/smartcontractkit/external-adapters-js/commit/3ffb5843c56db5d0c30839ea09a6dea962d5235f) Thanks [@mxiao-cll](https://github.com/mxiao-cll)! - Expose lib helper properly

## 1.0.0

### Major Changes

- [#4085](https://github.com/smartcontractkit/external-adapters-js/pull/4085) [`95fc9e3`](https://github.com/smartcontractkit/external-adapters-js/commit/95fc9e3833803b881d7e71d8e72e6513640b27d1) Thanks [@mohamed-mehany](https://github.com/mohamed-mehany)! - Adds first version of Data Engine EA
