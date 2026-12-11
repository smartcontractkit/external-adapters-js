---
'@chainlink/lo-tech-adapter': minor
'@chainlink/tickerlayer-adapter': minor
---

Add Binance spot top of book (`type: top_of_book_spot`) to the `markprice` endpoint. Tickerlayer also gets a `quote_normalisation` param (default `true`) to serve perps top of book in the venue's native currency, and rejects contradictory requests.
