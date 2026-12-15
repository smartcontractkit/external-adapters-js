# TICKERLAYER

![1.5.0](https://img.shields.io/github/package-json/v/smartcontractkit/external-adapters-js?filename=packages/sources/tickerlayer/package.json) ![v3](https://img.shields.io/badge/framework%20version-v3-blueviolet)

This document was generated automatically. Please see [README Generator](../../scripts#readme-generator) for more info.

## Environment Variables

| Required? |           Name           |                                            Description                                             |  Type  | Options |             Default             |
| :-------: | :----------------------: | :------------------------------------------------------------------------------------------------: | :----: | :-----: | :-----------------------------: |
|    ✅     |        `API_KEY`         |                                    An API key for Data Provider                                    | string |         |                                 |
|           |    `WS_API_ENDPOINT`     |                                   WS endpoint for Data Provider                                    | string |         | `wss://stream.tickerlayer.com/` |
|           |   `ROLL_DATE_TIMEZONE`   |                   The timezone used to convert the roll date to a unix timestamp                   | string |         |       `America/New_York`        |
|           | `ROLL_DATE_TIME_SECONDS` | The time in seconds since the start of the day to use to convert the roll date to a unix timestamp | number |         |               `0`               |

---

## Data Provider Rate Limits

There are no rate limits for this adapter.

---

## Input Parameters

| Required? |   Name   |     Description     |  Type  |                                                                                                                                    Options                                                                                                                                    | Default |
| :-------: | :------: | :-----------------: | :----: | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------: | :-----: |
|           | endpoint | The endpoint to use | string | [cme_futures](#stock_quotes-endpoint), [commodities](#stock_quotes-endpoint), [forex](#stock_quotes-endpoint), [markprice](#markprice-endpoint), [price](#stock-endpoint), [quotes](#stock_quotes-endpoint), [stock](#stock-endpoint), [stock_quotes](#stock_quotes-endpoint) | `stock` |

## Stock Endpoint

Supported names for this endpoint are: `price`, `stock`.

### Input Params

| Required? |   Name    |                   Aliases                   |                                                                            Description                                                                            |  Type  | Options | Default  | Depends On | Not Valid With |
| :-------: | :-------: | :-----------------------------------------: | :---------------------------------------------------------------------------------------------------------------------------------------------------------------: | :----: | :-----: | :------: | :--------: | :------------: |
|    ✅     |   base    | `asset`, `coin`, `from`, `symbol`, `ticker` |                                                                     The stock ticker to query                                                                     | string |         |          |            |                |
|           | assetType |                                             | The asset type is used to determine what channel to subscribe to. The Tickerlayer API supports "stocks", "forex", "crypto", "indices", "etfs", and "commodities". | string |         | `stocks` |            |                |

### Example

Request:

```json
{
  "data": {
    "endpoint": "stock",
    "base": "US:AAPL",
    "assetType": "stocks"
  }
}
```

---

## Stock_quotes Endpoint

Supported names for this endpoint are: `cme_futures`, `commodities`, `forex`, `quotes`, `stock_quotes`.

### Input Params

| Required? |    Name     |                   Aliases                   |                                                                            Description                                                                            |  Type   | Options | Default  | Depends On | Not Valid With |
| :-------: | :---------: | :-----------------------------------------: | :---------------------------------------------------------------------------------------------------------------------------------------------------------------: | :-----: | :-----: | :------: | :--------: | :------------: |
|    ✅     |    base     | `asset`, `coin`, `from`, `symbol`, `ticker` |                                                                     The stock ticker to query                                                                     | string  |         |          |            |                |
|           |  assetType  |                                             | The asset type is used to determine what channel to subscribe to. The Tickerlayer API supports "stocks", "forex", "crypto", "indices", "etfs", and "commodities". | string  |         | `stocks` |            |                |
|           | isOvernight |                                             |                                                              If true, report overnight session data                                                               | boolean |         |          |            |                |

### Example

Request:

```json
{
  "data": {
    "endpoint": "stock_quotes",
    "base": "US:AAPL",
    "assetType": "stocks",
    "isOvernight": true
  }
}
```

---

## Markprice Endpoint

`markprice` is the only supported name for this endpoint.

### Input Params

| Required? |        Name         | Aliases  |                                                                                                                     Description                                                                                                                     |  Type   |                           Options                            | Default | Depends On | Not Valid With |
| :-------: | :-----------------: | :------: | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------: | :-----: | :----------------------------------------------------------: | :-----: | :--------: | :------------: |
|    ✅     |      exchange       |          |                                                                                                    The exchange to obtain the market price from                                                                                                     | string  | `aster`, `binance`, `bybit`, `hyperliquid`, `lighter`, `okx` |         |            |                |
|    ✅     |        base         | `symbol` |                                                                                                       The symbol of the base quote asset pair                                                                                                       | string  |                                                              |         |            |                |
|    ✅     |        type         |          |                                                                          The type of the price to obtain. `top_of_book_spot` is only available for the `binance` exchange                                                                           | string  |    `mark_price`, `top_of_book_perps`, `top_of_book_spot`     |         |            |                |
|           | quote_normalisation |          | Whether the provider converts books to USD. `false` serves the venue books in their own currency (e.g. USDT). `top_of_book_spot` is only available native, so it requires `false`; `mark_price` is only available normalized, so it requires `true` | boolean |                                                              | `true`  |            |                |

### Example

Request:

```json
{
  "data": {
    "endpoint": "markprice",
    "exchange": "binance",
    "base": "BTCUSDT",
    "type": "mark_price",
    "quote_normalisation": true
  }
}
```

---

MIT License
