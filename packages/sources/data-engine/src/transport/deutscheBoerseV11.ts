import { DecodedV11Report } from '@chainlink/data-streams-sdk'
import { V11_MARKET_STATUSES } from '../endpoint/common'
import { BaseEndpointTypes } from '../endpoint/deutscheBoerseV11'
import { DECIMALS } from './utils'
import { createDataEngineTransport } from './wsTransportBase'

export const deutscheBoerseV11Transport = createDataEngineTransport<
  BaseEndpointTypes,
  DecodedV11Report
>({
  schemaVersion: 'V11',
  loggerName: 'deutscheBoerseV11Transport',
  extractData: (decoded) => {
    return {
      mid: decoded.mid.toString(),
      lastSeenTimestampNs: decoded.lastSeenTimestampNs.toString(),
      bid: decoded.bid.toString(),
      bidVolume: Number(decoded.bidVolume),
      ask: decoded.ask.toString(),
      askVolume: Number(decoded.askVolume),
      lastTradedPrice: decoded.lastTradedPrice.toString(),
      marketStatus: decoded.marketStatus,
      decimals: DECIMALS,
    }
  },
  reportTimestampS: (decoded) => Number(decoded.lastSeenTimestampNs / 10n ** 9n),
  reportMarketStatus: (decoded) => ({
    name: V11_MARKET_STATUSES[decoded.marketStatus],
    raw: decoded.marketStatus,
  }),
})
