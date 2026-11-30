# ARTEX_AMINA

![0.0.0](https://img.shields.io/github/package-json/v/smartcontractkit/external-adapters-js?filename=packages/sources/artex-amina/package.json) ![v3](https://img.shields.io/badge/framework%20version-v3-blueviolet)

This document was generated automatically. Please see [README Generator](../../scripts#readme-generator) for more info.

## Environment Variables

| Required? |        Name         |                         Description                         |  Type  | Options |               Default               |
| :-------: | :-----------------: | :---------------------------------------------------------: | :----: | :-----: | :---------------------------------: |
|           |   `API_ENDPOINT`    |     The origin of the AMINA Public API, without a path      | string |         | `https://integration.aminagroup.io` |
|    ✅     |   `AMINA_USER_ID`   | The AMINA user ID that the positions request is signed with | string |         |                                     |
|    ✅     |  `AMINA_PASSWORD`   |               The password of the AMINA user                | string |         |                                     |
|    ✅     | `AMINA_HMAC_SECRET` |      The HMAC secret that signs each positions request      | string |         |                                     |

---

## Data Provider Rate Limits

There are no rate limits for this adapter.

---

## Input Parameters

| Required? |   Name   |     Description     |  Type  |             Options              |   Default   |
| :-------: | :------: | :-----------------: | :----: | :------------------------------: | :---------: |
|           | endpoint | The endpoint to use | string | [positions](#positions-endpoint) | `positions` |

## Positions Endpoint

`positions` is the only supported name for this endpoint.

### Input Params

| Required? |      Name       | Aliases |                                 Description                                 |  Type  | Options | Default | Depends On | Not Valid With |
| :-------: | :-------------: | :-----: | :-------------------------------------------------------------------------: | :----: | :-----: | :-----: | :--------: | :------------: |
|    ✅     |    portfolio    |         |             The AMINA portfolio number that holds the position              | string |         |         |            |                |
|    ✅     |      isin       |         |        The ISIN of the position whose quantity the adapter publishes        | string |         |         |            |                |
|    ✅     | agreementNumber |         | The agreement number that the provider checks against the positions request | string |         |         |            |                |

### Example

Request:

```json
{
  "data": {
    "endpoint": "positions",
    "portfolio": "900000001",
    "isin": "DE0000000001",
    "agreementNumber": "111111-1"
  }
}
```

---

MIT License
