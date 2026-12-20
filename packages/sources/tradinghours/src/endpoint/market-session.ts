import {
  AdapterEndpoint,
  marketStatusEndpointInputParametersDefinition,
  MarketStatusResultResponse,
} from '@chainlink/external-adapter-framework/adapter'
import { InputParameters } from '@chainlink/external-adapter-framework/validation'

import { config } from '../config'
import { transport } from '../transport/market-session'
import { isValidTimezone, markets } from '../transport/utils'
import {
  AdapterError,
  AdapterInputError,
} from '@chainlink/external-adapter-framework/validation/error'

const inputParameters = new InputParameters({
  market: {
    aliases: [],
    type: 'string',
    description: 'The name of the market',
    options: [...markets, ...markets.map((market) => market.toUpperCase())],
    required: true,
  },
  type: marketStatusEndpointInputParametersDefinition.type,
  timezone: {
    type: 'string',
    description: 'America/New_York means Eastern Time Zone',
    required: true,
  },
})

export type BaseEndpointTypes = {
  Parameters: typeof inputParameters.definition
  Response: {
    Result: null
    Data: {
      result: {
        status: MarketStatusResultResponse['Result']
        statusString: string
        time: string
        // Optional: upstream omits `end` on some phases; the parser logs a warning
        // when a recognized phase lacks it (consumers fall back to their hard-coded
        // schedule for closed-span starts).
        endTime?: string
      }[]
    }
  }
  Settings: typeof config.settings
}

export const marketSessionEndpoint = new AdapterEndpoint({
  name: 'market-session',
  transport,
  inputParameters,
  requestTransforms: [
    (req) => {
      const data = req.requestContext.data
      data.market = data.market.toLowerCase()
      return req
    },
  ],
  customInputValidation: (req): AdapterError | undefined => {
    const { timezone } = req.requestContext.data
    if (!isValidTimezone(timezone)) {
      throw new AdapterInputError({
        statusCode: 400,
        message: `Invalid IANA timezone: ${timezone}`,
      })
    }
    return
  },
})
