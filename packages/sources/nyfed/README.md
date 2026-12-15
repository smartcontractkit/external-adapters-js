# NYFED

![1.0.14](https://img.shields.io/github/package-json/v/smartcontractkit/external-adapters-js?filename=packages/sources/nyfed/package.json) ![v3](https://img.shields.io/badge/framework%20version-v3-blueviolet)

This document was generated automatically. Please see [README Generator](../../scripts#readme-generator) for more info.

## Environment Variables

| Required? |      Name      |            Description            |  Type  | Options |                              Default                               |
| :-------: | :------------: | :-------------------------------: | :----: | :-----: | :----------------------------------------------------------------: |
|           | `API_ENDPOINT` | An API endpoint for Data Provider | string |         | `https://markets.newyorkfed.org/api/rates/secured/all/latest.json` |

---

## Data Provider Rate Limits

|  Name   | Requests/credits per second | Requests/credits per minute | Requests/credits per hour |       Note        |
| :-----: | :-------------------------: | :-------------------------: | :-----------------------: | :---------------: |
| default |                             |              6              |                           | Reasonable limits |

---

## Input Parameters

| Required? |   Name   |     Description     |  Type  |        Options         | Default |
| :-------: | :------: | :-----------------: | :----: | :--------------------: | :-----: |
|           | endpoint | The endpoint to use | string | [rate](#rate-endpoint) | `rate`  |

## Rate Endpoint

`rate` is the only supported name for this endpoint.

### Input Params

| Required? |    Name     | Aliases |                         Description                          |  Type  | Options |    Default    | Depends On | Not Valid With |
| :-------: | :---------: | :-----: | :----------------------------------------------------------: | :----: | :-----: | :-----------: | :--------: | :------------: |
|    ✅     |   symbol    |         |            Symbol of the rate you are looking for            | string |         |               |            |                |
|           | resultField |         | Field of the matching refRates entry to return as the result | string |         | `percentRate` |            |                |

### Example

Request:

```json
{
  "data": {
    "endpoint": "rate",
    "symbol": "SOFR",
    "resultField": "percentRate"
  }
}
```

---

MIT License
