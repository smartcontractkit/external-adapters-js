# FIGURE_ABS

![1.0.0](https://img.shields.io/github/package-json/v/smartcontractkit/external-adapters-js?filename=packages/sources/figure-abs/package.json) ![v3](https://img.shields.io/badge/framework%20version-v3-blueviolet)

This document was generated automatically. Please see [README Generator](../../scripts#readme-generator) for more info.

## Environment Variables

| Required? |           Name            |                                        Description                                         |  Type  | Options |                Default                 |
| :-------: | :-----------------------: | :----------------------------------------------------------------------------------------: | :----: | :-----: | :------------------------------------: |
|    ✅     |     `CANTOR_DATA_URL`     |                 URL serving the Cantor price/factor data as a JSON string.                 | string |         |                                        |
|    ✅     |     `CANTOR_API_KEY`      |                 API key for CANTOR_DATA_URL, sent as the x-api-key header.                 | string |         |                                        |
|           | `FIGURE_ATS_BASE_API_URL` |                           Base URL of the Figure ATS public API.                           | string |         | `https://api.figuremarkets.com/public` |
|           |  `BACKGROUND_EXECUTE_MS`  | The amount of time the background execute should sleep before performing the next request. | number |         |                `10000`                 |

---

## Data Provider Rate Limits

There are no rate limits for this adapter.

---

## Input Parameters

| Required? |   Name   |     Description     |  Type  |         Options          | Default |
| :-------: | :------: | :-----------------: | :----: | :----------------------: | :-----: |
|           | endpoint | The endpoint to use | string | [price](#price-endpoint) | `price` |

## Price Endpoint

`price` is the only supported name for this endpoint.

### Input Params

| Required? |      Name      | Aliases |                                 Description                                 |   Type   |        Options        | Default | Depends On | Not Valid With |
| :-------: | :------------: | :-----: | :-------------------------------------------------------------------------: | :------: | :-------------------: | :-----: | :--------: | :------------: |
|    ✅     | enabledSources |         |    Sources to take the max over. Known ids: cantor, figureAts. Required     | string[] | `cantor`, `figureAts` |         |            |                |
|           |  figureMarket  |         |    Figure market id, e.g. FABS-YLDS. Required when figureAts is enabled     |  string  |                       |         |            |                |
|           |     coupon     |         | Annual note rate as a decimal (e.g. 0.065). Used in cantor leg calculation. |  number  |                       |         |            |                |
|           |    unitFace    |         |      Original face per unit in dollars. Used in cantor leg calculation      |  number  |                       | `1000`  |            |                |

### Example

Request:

```json
{
  "data": {
    "endpoint": "price",
    "enabledSources": ["cantor"],
    "coupon": 0.065,
    "unitFace": 1000
  }
}
```

---

MIT License
