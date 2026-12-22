# @chainlink/lo-tech-adapter

## 2.0.0

### Major Changes

- [#5708](https://github.com/smartcontractkit/external-adapters-js/pull/5708) [`c42cbc0`](https://github.com/smartcontractkit/external-adapters-js/commit/c42cbc08ff04e5852bf651f2405633de9a88993e) Thanks [@mxiao-cll](https://github.com/mxiao-cll)! - If you have ASIA_WS_API_ENDPOINT set, the value has changed, reach out to CLL if you don't know what the new value should be.

## 1.6.0

### Minor Changes

- [#5687](https://github.com/smartcontractkit/external-adapters-js/pull/5687) [`bc980ac`](https://github.com/smartcontractkit/external-adapters-js/commit/bc980ac9979ccbc1b2172441295ef1d783a3b044) Thanks [@alejoberardino](https://github.com/alejoberardino)! - Add Binance spot top of book (`type: top_of_book_spot`) to the `markprice` endpoint. Tickerlayer also gets a `quote_normalisation` param (default `true`) to serve perps top of book in the venue's native currency, and rejects contradictory requests.

## 1.5.1

### Patch Changes

- [#5659](https://github.com/smartcontractkit/external-adapters-js/pull/5659) [`c73768e`](https://github.com/smartcontractkit/external-adapters-js/commit/c73768e2fbb833a776bc987ea26aa4c366cf7d30) Thanks [@mxiao-cll](https://github.com/mxiao-cll)! - Add lighter to lo-tech

## 1.5.0

### Minor Changes

- [#5638](https://github.com/smartcontractkit/external-adapters-js/pull/5638) [`91e9f1f`](https://github.com/smartcontractkit/external-adapters-js/commit/91e9f1f95064ebe5dd962125b748bcd867c5a7ce) Thanks [@mxiao-cll](https://github.com/mxiao-cll)! - Add new endpoint markprice

## 1.4.0

### Minor Changes

- [#5515](https://github.com/smartcontractkit/external-adapters-js/pull/5515) [`15f7777`](https://github.com/smartcontractkit/external-adapters-js/commit/15f77776c9677f64d1b77761c10bb5e2e2b3f140) Thanks [@alecgard](https://github.com/alecgard)! - Proxy JS adapter debug endpoints (e.g. /debug/settings/raw) through the streams adapter

### Patch Changes

- [#5529](https://github.com/smartcontractkit/external-adapters-js/pull/5529) [`73ecd9f`](https://github.com/smartcontractkit/external-adapters-js/commit/73ecd9fff0f6718f981b188a582ea90fad657cd4) Thanks [@alecgard](https://github.com/alecgard)! - Rebuild on Node 22.23.4 with upgraded ca-certificates

## 1.3.2

### Patch Changes

- [#5460](https://github.com/smartcontractkit/external-adapters-js/pull/5460) [`68d2033`](https://github.com/smartcontractkit/external-adapters-js/commit/68d20339ffa936cbc3a74a28e37c2c6682dea019) Thanks [@denis-chernov-smartcontract](https://github.com/denis-chernov-smartcontract)! - Add adapterVersion and proto to observation meta

## 1.3.1

### Patch Changes

- [#5450](https://github.com/smartcontractkit/external-adapters-js/pull/5450) [`cea201b`](https://github.com/smartcontractkit/external-adapters-js/commit/cea201bba9c89928d83000f002eadb7f54d58ab1) Thanks [@denis-chernov-smartcontract](https://github.com/denis-chernov-smartcontract)! - fix for gRPC edge case

## 1.3.0

### Minor Changes

- [#5406](https://github.com/smartcontractkit/external-adapters-js/pull/5406) [`09d4e02`](https://github.com/smartcontractkit/external-adapters-js/commit/09d4e0222eeff6371bab11f2dd38ad11c139f772) Thanks [@dskloetc](https://github.com/dskloetc)! - Add field price_goldman_continuous_roll to cme_futures endpoint

## 1.2.2

### Patch Changes

- [#5370](https://github.com/smartcontractkit/external-adapters-js/pull/5370) [`606d155`](https://github.com/smartcontractkit/external-adapters-js/commit/606d1557216d67ab8bdfa098e6404ea6a184ec42) Thanks [@akuzni2](https://github.com/akuzni2)! - Convert adapter response `expiry_date` from date string to unix epoch seconds (start of day in `ROLL_DATE_TIMEZONE`).

  Bump `@chainlink/external-adapter-framework` to 2.19.1.

## 1.2.1

### Patch Changes

- [#5359](https://github.com/smartcontractkit/external-adapters-js/pull/5359) [`baeb9d0`](https://github.com/smartcontractkit/external-adapters-js/commit/baeb9d03a5b08470d5bfa772ca87b68744ae2c5e) Thanks [@denis-chernov-smartcontract](https://github.com/denis-chernov-smartcontract)! - gRPC subscription snapshot fix

## 1.2.0

### Minor Changes

- [#5356](https://github.com/smartcontractkit/external-adapters-js/pull/5356) [`60518a5`](https://github.com/smartcontractkit/external-adapters-js/commit/60518a5e2272df818f9b17f38eaa858b7be7a8a0) Thanks [@dskloetc](https://github.com/dskloetc)! - Add extra fields in futures response

- [#5311](https://github.com/smartcontractkit/external-adapters-js/pull/5311) [`f8c5b49`](https://github.com/smartcontractkit/external-adapters-js/commit/f8c5b495109315481042233f6aaf684627066e57) Thanks [@mmcallister-cll](https://github.com/mmcallister-cll)! - add stock endpoint alias

## 1.1.0

### Minor Changes

- [#5194](https://github.com/smartcontractkit/external-adapters-js/pull/5194) [`396d242`](https://github.com/smartcontractkit/external-adapters-js/commit/396d2420091cf2d3550a53211f647084cb860d76) Thanks [@dskloetc](https://github.com/dskloetc)! - Add cme_futures endpoint

## 1.0.2

### Patch Changes

- [#5030](https://github.com/smartcontractkit/external-adapters-js/pull/5030) [`d9b1620`](https://github.com/smartcontractkit/external-adapters-js/commit/d9b1620f9b26ca07ebc38f8d427c42558f200226) Thanks [@dskloetc](https://github.com/dskloetc)! - Bumped framework version

## 1.0.1

### Patch Changes

- [#4988](https://github.com/smartcontractkit/external-adapters-js/pull/4988) [`00638e5`](https://github.com/smartcontractkit/external-adapters-js/commit/00638e57a587d583f309cb8c88366eb82e7d5b4d) Thanks [@dskloetc](https://github.com/dskloetc)! - Improve error handling

## 1.0.0

### Major Changes

- [#4983](https://github.com/smartcontractkit/external-adapters-js/pull/4983) [`b17eb9f`](https://github.com/smartcontractkit/external-adapters-js/commit/b17eb9f3925cb13545f94205eb40aa8cfa5d2e3b) Thanks [@dskloetc](https://github.com/dskloetc)! - Use different websockets for different regions

- [#4975](https://github.com/smartcontractkit/external-adapters-js/pull/4975) [`cfe4b6a`](https://github.com/smartcontractkit/external-adapters-js/commit/cfe4b6a0afef522d10bd33414ac919337bce738b) Thanks [@dskloetc](https://github.com/dskloetc)! - Initial code

### Patch Changes

- [#4985](https://github.com/smartcontractkit/external-adapters-js/pull/4985) [`f2ee004`](https://github.com/smartcontractkit/external-adapters-js/commit/f2ee0042c5ff9e1c004ea8f586e435e594b26268) Thanks [@dskloetc](https://github.com/dskloetc)! - Update framework dependency

- [#4984](https://github.com/smartcontractkit/external-adapters-js/pull/4984) [`5d942d9`](https://github.com/smartcontractkit/external-adapters-js/commit/5d942d9bda8c1dae591bd3b113af8cc7d1f65be2) Thanks [@dskloetc](https://github.com/dskloetc)! - Add zero volume and human readable ingress time

- [#4978](https://github.com/smartcontractkit/external-adapters-js/pull/4978) [`44fc361`](https://github.com/smartcontractkit/external-adapters-js/commit/44fc361ee8c0a5590783573c1117328fdd43985f) Thanks [@dskloetc](https://github.com/dskloetc)! - Add unit test for StockQuotesWebSocketTransport

- [#4982](https://github.com/smartcontractkit/external-adapters-js/pull/4982) [`ce5ff45`](https://github.com/smartcontractkit/external-adapters-js/commit/ce5ff453ad3519582c8a7c55c0501a66fb5aaa43) Thanks [@dskloetc](https://github.com/dskloetc)! - Send keep-alive ping on heartbeat
