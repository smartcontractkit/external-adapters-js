import { DecodedV8Report } from '@chainlink/data-streams-sdk'
import { V8_MARKET_STATUSES } from '../endpoint/common'
import { BaseEndpointTypes } from '../endpoint/rwaV8'
import { DECIMALS } from './utils'
import { createDataEngineTransport } from './wsTransportBase'

export const rwaV8Transport = createDataEngineTransport<BaseEndpointTypes, DecodedV8Report>({
  schemaVersion: 'V8',
  loggerName: 'rwaV8Transport',
  extractData: (decoded) => {
    return {
      midPrice: decoded.midPrice.toString(),
      marketStatus: decoded.marketStatus,
      decimals: DECIMALS,
    }
  },
  reportTimestampS: (decoded) => decoded.lastUpdateTimestamp / 10 ** 9,
  reportMarketStatus: (decoded) => ({
    name: V8_MARKET_STATUSES[decoded.marketStatus],
    raw: decoded.marketStatus,
  }),
})
