# @chainlink/tickerlayer-adapter

## 1.5.0

### Minor Changes

- [#5687](https://github.com/smartcontractkit/external-adapters-js/pull/5687) [`bc980ac`](https://github.com/smartcontractkit/external-adapters-js/commit/bc980ac9979ccbc1b2172441295ef1d783a3b044) Thanks [@alejoberardino](https://github.com/alejoberardino)! - Add Binance spot top of book (`type: top_of_book_spot`) to the `markprice` endpoint. Tickerlayer also gets a `quote_normalisation` param (default `true`) to serve perps top of book in the venue's native currency, and rejects contradictory requests.

## 1.4.0

### Minor Changes

- [#5650](https://github.com/smartcontractkit/external-adapters-js/pull/5650) [`d30db39`](https://github.com/smartcontractkit/external-adapters-js/commit/d30db39c8affe1b1d274a3ec6eaa0f1cf6160c36) Thanks [@mxiao-cll](https://github.com/mxiao-cll)! - Add markprice endpoint

### Patch Changes

- [#5645](https://github.com/smartcontractkit/external-adapters-js/pull/5645) [`722ea1d`](https://github.com/smartcontractkit/external-adapters-js/commit/722ea1d7b1503ec1c4a811d1d7037ea2c7f18a9a) Thanks [@mxiao-cll](https://github.com/mxiao-cll)! - Support 0 trading_day_of_month

## 1.3.0

### Minor Changes

- [#5618](https://github.com/smartcontractkit/external-adapters-js/pull/5618) [`fdd74fd`](https://github.com/smartcontractkit/external-adapters-js/commit/fdd74fdc97b880950ea54e1fc0bad79ef642fb16) Thanks [@mxiao-cll](https://github.com/mxiao-cll)! - Support futures

### Patch Changes

- [#5610](https://github.com/smartcontractkit/external-adapters-js/pull/5610) [`0dc83d2`](https://github.com/smartcontractkit/external-adapters-js/commit/0dc83d2e7445be41554822d05a2b2313787938a2) Thanks [@mxiao-cll](https://github.com/mxiao-cll)! - Support FX and Indices

## 1.2.1

### Patch Changes

- [#5543](https://github.com/smartcontractkit/external-adapters-js/pull/5543) [`c513c02`](https://github.com/smartcontractkit/external-adapters-js/commit/c513c020b292fe68069d586aad4dd22c8efcdbb3) Thanks [@mxiao-cll](https://github.com/mxiao-cll)! - set bid size and ask size to 0 for overnight

## 1.2.0

### Minor Changes

- [#5515](https://github.com/smartcontractkit/external-adapters-js/pull/5515) [`15f7777`](https://github.com/smartcontractkit/external-adapters-js/commit/15f77776c9677f64d1b77761c10bb5e2e2b3f140) Thanks [@alecgard](https://github.com/alecgard)! - Proxy JS adapter debug endpoints (e.g. /debug/settings/raw) through the streams adapter

- [#5522](https://github.com/smartcontractkit/external-adapters-js/pull/5522) [`4ee115b`](https://github.com/smartcontractkit/external-adapters-js/commit/4ee115b4381372117682cc4cd324adff171e2a33) Thanks [@mxiao-cll](https://github.com/mxiao-cll)! - Support overnight

### Patch Changes

- [#5529](https://github.com/smartcontractkit/external-adapters-js/pull/5529) [`73ecd9f`](https://github.com/smartcontractkit/external-adapters-js/commit/73ecd9fff0f6718f981b188a582ea90fad657cd4) Thanks [@alecgard](https://github.com/alecgard)! - Rebuild on Node 22.23.4 with upgraded ca-certificates

## 1.1.4

### Patch Changes

- [#5460](https://github.com/smartcontractkit/external-adapters-js/pull/5460) [`68d2033`](https://github.com/smartcontractkit/external-adapters-js/commit/68d20339ffa936cbc3a74a28e37c2c6682dea019) Thanks [@denis-chernov-smartcontract](https://github.com/denis-chernov-smartcontract)! - Add adapterVersion and proto to observation meta

## 1.1.3

### Patch Changes

- [#5450](https://github.com/smartcontractkit/external-adapters-js/pull/5450) [`cea201b`](https://github.com/smartcontractkit/external-adapters-js/commit/cea201bba9c89928d83000f002eadb7f54d58ab1) Thanks [@denis-chernov-smartcontract](https://github.com/denis-chernov-smartcontract)! - fix for gRPC edge case

## 1.1.2

### Patch Changes

- [#5359](https://github.com/smartcontractkit/external-adapters-js/pull/5359) [`baeb9d0`](https://github.com/smartcontractkit/external-adapters-js/commit/baeb9d03a5b08470d5bfa772ca87b68744ae2c5e) Thanks [@denis-chernov-smartcontract](https://github.com/denis-chernov-smartcontract)! - gRPC subscription snapshot fix

## 1.1.1

### Patch Changes

- [#5315](https://github.com/smartcontractkit/external-adapters-js/pull/5315) [`d6627ef`](https://github.com/smartcontractkit/external-adapters-js/commit/d6627effa7cb34db57084a916d025d2ba231ed39) Thanks [@denis-chernov-smartcontract](https://github.com/denis-chernov-smartcontract)! - gRPC transport support

## 1.1.0

### Minor Changes

- [#5296](https://github.com/smartcontractkit/external-adapters-js/pull/5296) [`ec2726b`](https://github.com/smartcontractkit/external-adapters-js/commit/ec2726bea00035677df6f252c37a4df4c8894cab) Thanks [@dskloetc](https://github.com/dskloetc)! - Support additional asset types

### Patch Changes

- [#5295](https://github.com/smartcontractkit/external-adapters-js/pull/5295) [`b582de7`](https://github.com/smartcontractkit/external-adapters-js/commit/b582de7153b64d1f3da1aabab2d275ef10cf356b) Thanks [@dskloetc](https://github.com/dskloetc)! - Minor refactoring to align endpoints.

## 1.0.0

### Major Changes

- [#5226](https://github.com/smartcontractkit/external-adapters-js/pull/5226) [`793afad`](https://github.com/smartcontractkit/external-adapters-js/commit/793afade7afb9555ff9fa49f048e449f50a3fe59) Thanks [@dskloetc](https://github.com/dskloetc)! - Initial version with stock endpoint

### Minor Changes

- [#5228](https://github.com/smartcontractkit/external-adapters-js/pull/5228) [`3a19fbc`](https://github.com/smartcontractkit/external-adapters-js/commit/3a19fbc9394f98807bc3afe6d2f98154002031be) Thanks [@dskloetc](https://github.com/dskloetc)! - Add stock_quotes endpoint
