import { AdapterEndpoint } from '@chainlink/external-adapter-framework/adapter'
import { InputParameters } from '@chainlink/external-adapter-framework/validation'
import { config } from '../config'
import { deutscheBoerseV11Transport } from '../transport/deutscheBoerseV11'
import {
  commonInputParams,
  marketStatusInputParam,
  V11_MARKET_STATUS_NOTE,
  V11_MARKET_STATUSES,
  validateAllowedMarketStatuses,
} from './common'

export const inputParameters = new InputParameters(
  {
    ...commonInputParams,
    ...marketStatusInputParam(V11_MARKET_STATUSES, V11_MARKET_STATUS_NOTE),
  },
  [
    {
      feedId: '0x0008707410e2c111fb0e80cab2fa004b215eea2d95b106e700243f9ebcc8fbd9',
      allowedMarketStatuses: ['regular'],
    },
  ],
)

export type BaseEndpointTypes = {
  Parameters: typeof inputParameters.definition
  Response: {
    Result: string | null
    Data: {
      mid: string
      lastSeenTimestampNs: string
      bid: string
      bidVolume: number
      ask: string
      askVolume: number
      lastTradedPrice: string
      marketStatus: number
      decimals: number
    }
  }
  Settings: typeof config.settings
}

export const endpoint = new AdapterEndpoint({
  name: 'deutscheBoerse-v11',
  aliases: ['v11'],
  transport: deutscheBoerseV11Transport,
  inputParameters,
  customInputValidation: validateAllowedMarketStatuses,
})
