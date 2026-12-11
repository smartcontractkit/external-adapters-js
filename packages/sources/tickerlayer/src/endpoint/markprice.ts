import { AdapterEndpoint } from '@chainlink/external-adapter-framework/adapter'
import { TransportRoutes } from '@chainlink/external-adapter-framework/transports'
import { InputParameters } from '@chainlink/external-adapter-framework/validation'
import { AdapterError } from '@chainlink/external-adapter-framework/validation/error'
import { TypeFromDefinition } from '@chainlink/external-adapter-framework/validation/input-params'
import { config } from '../config'
import {
  isNativeMode,
  nativeWsTransport,
  PRICE_TYPES,
  PriceType,
  toDataProviderId,
  wsTransport,
} from '../transport/markprice'

export const inputParameters = new InputParameters(
  {
    exchange: {
      description: 'The exchange to obtain the market price from',
      required: true,
      type: 'string',
      options: [...new Set(Object.values(PRICE_TYPES).flatMap((t) => Object.keys(t.sources)))],
    },
    base: {
      aliases: ['symbol'],
      description: 'The symbol of the base quote asset pair',
      required: true,
      type: 'string',
    },
    type: {
      description:
        'The type of the price to obtain. `top_of_book_spot` is only available for the `binance` exchange',
      required: true,
      type: 'string',
      options: Object.keys(PRICE_TYPES) as PriceType[],
    },
    quote_normalisation: {
      description:
        'Whether the provider converts books to USD. `false` serves the venue books in their own currency (e.g. USDT). `top_of_book_spot` is only available native, so it requires `false`; `mark_price` is only available normalized, so it requires `true`',
      required: false,
      type: 'boolean',
      default: true,
    },
  },
  [
    {
      exchange: 'binance',
      base: 'BTCUSDT',
      type: 'mark_price',
      quote_normalisation: true,
    },
  ],
)

export type BaseEndpointTypes = {
  Parameters: typeof inputParameters.definition
  Settings: typeof config.settings
  Response: {
    Result: null
    Data: {
      mid: number
      bid: number
      ask: number
    }
  }
}

// Why a request can't be served, if it can't
const invalidRequest = ({
  exchange,
  type,
  quote_normalisation,
}: TypeFromDefinition<typeof inputParameters.definition>): string | undefined => {
  if (!toDataProviderId(exchange, type)) {
    return `Exchange '${exchange}' is not supported for type '${type}'`
  }
  if (type === 'top_of_book_spot' && quote_normalisation !== false) {
    return 'top_of_book_spot is only available native, set quote_normalisation to false'
  }
  if (type === 'mark_price' && quote_normalisation === false) {
    return 'mark_price is only available normalized, quote_normalisation cannot be false'
  }
  return undefined
}

export const endpoint = new AdapterEndpoint({
  name: 'markprice',
  // Normalized and native requests get a websocket each (see `isNativeMode`)
  transportRoutes: new TransportRoutes<BaseEndpointTypes>()
    .register('normalized', wsTransport)
    .register('native', nativeWsTransport),
  customRouter: (req) => (isNativeMode(req.requestContext.data) ? 'native' : 'normalized'),
  inputParameters,
  customInputValidation: (req): undefined => {
    const invalid = invalidRequest(req.requestContext.data)
    if (invalid) {
      throw new AdapterError({ statusCode: 400, message: invalid })
    }
    return
  },
  requestTransforms: [
    (request) =>
      (request.requestContext.data.base = request.requestContext.data.base.toUpperCase()),
  ],
})
