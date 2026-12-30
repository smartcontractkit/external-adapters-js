import {
  AdapterEndpoint,
  priceEndpointInputParametersDefinition,
} from '@chainlink/external-adapter-framework/adapter'
import { InputParameters } from '@chainlink/external-adapter-framework/validation'
import { AdapterInputError } from '@chainlink/external-adapter-framework/validation/error'
import { config } from '../config'
import { COMMODITY_ALL_PREFIX } from '../lib/futures'
import {
  buildQuoteTransport,
  getSymbol,
  invalidSymbols,
  WsTransportTypes,
} from '../transport/stock_quotes'
import { FillFirstTransportRoutes } from './common'

export const inputParameters = new InputParameters(
  {
    ...priceEndpointInputParametersDefinition,
    requireVolume: {
      default: false,
      description: 'If true, throw error if bid/ask volume is invalid',
      type: 'boolean',
    },
    assetType: {
      description: 'The type of asset (e.g., futures)',
      type: 'string',
    },
  },
  [
    {
      base: 'Equity:US:AAPL',
      quote: 'USD',
      requireVolume: false,
    },
    {
      base: 'Equity:US:AAPL/USD',
      quote: 'USD',
      requireVolume: false,
    },
  ],
)

export type BaseEndpointTypes = {
  Parameters: typeof inputParameters.definition
  Response: {
    Result: number | null
    Data: {
      mid_price: number
      bid_price: number
      bid_volume: number | null
      ask_price: number
      ask_volume: number | null
      last_price: number | null
      // For cme_futures
      expiry_date?: number
      roll_date?: number
      contract_month?: number
      price_goldman_roll?: number
      trading_day_of_month?: number
      price_goldman_continuous_roll?: number
    }
  }
  Settings: typeof config.settings
}

const transportRoutes = new FillFirstTransportRoutes<WsTransportTypes>(buildQuoteTransport)

export const endpoint = new AdapterEndpoint({
  name: 'stock_quotes',
  aliases: ['stock', 'cme_futures'],
  inputParameters,
  customInputValidation: (_, settings): AdapterInputError | undefined => {
    if (!settings.QUOTES_API_KEY) {
      throw new AdapterInputError({
        statusCode: 400,
        message: 'QUOTES_API_KEY is required for stock_quotes endpoint',
      })
    }
    return
  },
  transportRoutes: transportRoutes.getTransportRoutes(),
  defaultTransport: transportRoutes.defaultTransportName(),
  customRouter: (req, settings) =>
    transportRoutes.routeRequest(
      getSymbol(req.requestContext.data),
      settings.MAX_SUBSCRIPTIONS_PER_TRANSPORT,
    ),
  requestTransforms: [
    (req) => {
      const symbol = getSymbol(req.requestContext.data)
      // customInputValidation run before overrides
      if (invalidSymbols.has(symbol)) {
        throw new AdapterInputError({
          statusCode: 400,
          message: 'The requested pair does not exist, is inactive, or is suspended.',
        })
      }
      if (symbol.split('/').some((part) => !part.trim())) {
        throw new AdapterInputError({
          statusCode: 400,
          message: 'base or quote cannot be empty',
        })
      }
      req.requestContext.data.base = symbol
      req.requestContext.data.quote = 'USD'

      if (req.requestContext.requestEndpointName === 'cme_futures') {
        if (!symbol.startsWith(COMMODITY_ALL_PREFIX)) {
          throw new AdapterInputError({
            statusCode: 400,
            message: `Invalid base for cme_futures endpoint, must start with ${COMMODITY_ALL_PREFIX}`,
          })
        }
        if (req.requestContext.data.requireVolume) {
          throw new AdapterInputError({
            statusCode: 400,
            message: `cme_futures endpoint does not support requireVolume`,
          })
        }
        req.requestContext.data.assetType = 'futures'
      } else {
        if (symbol.startsWith(COMMODITY_ALL_PREFIX)) {
          throw new AdapterInputError({
            statusCode: 400,
            message: `For base that start with ${COMMODITY_ALL_PREFIX}, must use cme_futures endpoint`,
          })
        }
        req.requestContext.data.assetType = undefined
      }
    },
  ],
})
