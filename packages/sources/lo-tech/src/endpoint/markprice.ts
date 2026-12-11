import { AdapterDependencies, AdapterEndpoint } from '@chainlink/external-adapter-framework/adapter'
import { TransportRoutes } from '@chainlink/external-adapter-framework/transports'
import { InputParameters } from '@chainlink/external-adapter-framework/validation'
import { AdapterError } from '@chainlink/external-adapter-framework/validation/error'
import { config, getVenues } from '../config'
import { isNativeMode, isSpotSymbol, MarkPriceSocketTransport } from '../transport/markprice'

const topOfBookTypes = ['top_of_book_perps', 'top_of_book_spot']

export const inputParameters = new InputParameters(
  {
    exchange: {
      description: 'The exchange to obtain the market price from',
      required: true,
      type: 'string',
    },
    base: {
      aliases: ['symbol'],
      description: 'The symbol of the base quote asset pair',
      required: true,
      type: 'string',
    },
    type: {
      description:
        'The type of the price to obtain. `top_of_book_spot` requires `base` in the lo:tech spot format, e.g. BTC-USDT:SPOT',
      required: false,
      type: 'string',
      default: 'top_of_book_perps',
      options: topOfBookTypes,
    },
    quote_normalisation: {
      description:
        'Whether the provider converts perpetual books to USD. `false` serves them in the venue currency (e.g. USDT). Spot is only available native, so it requires `false`',
      required: false,
      type: 'boolean',
      default: true,
    },
  },
  [
    {
      exchange: 'binance',
      base: 'S|NVDA-USDT:PERP:LINEAR',
      type: 'top_of_book_perps',
      quote_normalisation: true,
    },
    {
      exchange: 'binance',
      base: 'BTC-USDT:SPOT',
      type: 'top_of_book_spot',
      quote_normalisation: false,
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

class MarkPriceEndpoint extends AdapterEndpoint<BaseEndpointTypes> {
  async initialize(
    adapterName: string,
    dependencies: AdapterDependencies,
    adapterSettings: BaseEndpointTypes['Settings'],
  ): Promise<void> {
    getVenues(adapterSettings.PERPETUALS_VENUE).forEach((venue) => {
      this.transportRoutes.register(venue, new MarkPriceSocketTransport(venue, false))
      this.transportRoutes.register(`${venue}native`, new MarkPriceSocketTransport(venue, true))
    })
    await super.initialize(adapterName, dependencies, adapterSettings)
  }
}

// Only supports TOP_OF_BOOK, for perpetuals and spot. Each venue has a websocket per quote mode
// (transport names can only be lowercase letters, hence `<venue>native`)
export const endpoint = new MarkPriceEndpoint({
  name: 'markprice',
  transportRoutes: new TransportRoutes<BaseEndpointTypes>(),
  customRouter: ({ requestContext: { data } }) =>
    `${data.exchange.toLowerCase()}${isNativeMode(data) ? 'native' : ''}`,
  inputParameters,
  customInputValidation: (req, settings): undefined => {
    if (!settings.FUTURES_API_KEY) {
      throw new AdapterError({
        statusCode: 500,
        message: 'FUTURES_API_KEY must be set in the environment to use the `markprice` endpoint',
      })
    }
    const { type, quote_normalisation } = req.requestContext.data
    if (type === 'top_of_book_spot' && quote_normalisation !== false) {
      throw new AdapterError({
        statusCode: 400,
        message: 'top_of_book_spot is only available native, set quote_normalisation to false',
      })
    }
    return
  },
  requestTransforms: [
    (req) => {
      req.requestContext.data.exchange = req.requestContext.data.exchange.toLowerCase()
      req.requestContext.data.base = req.requestContext.data.base.toUpperCase()
    },
    // Runs after the symbol overrider (which runs first), so `base` is the symbol that will be
    // subscribed. `type` decides how the topic is subscribed (quote currency) and how responses are
    // keyed, so it has to agree with the symbol. Spot symbols are lo:tech's own form
    // (BTC-USDT:SPOT), passed as is, either directly or through an `overrides` entry.
    (req) => {
      const { base, type } = req.requestContext.data
      if ((type === 'top_of_book_spot') !== isSpotSymbol(base)) {
        throw new AdapterError({
          statusCode: 400,
          message:
            type === 'top_of_book_spot'
              ? `'${base}' is not a lo:tech spot symbol, expected the form BASE-QUOTE:SPOT (e.g. BTC-USDT:SPOT)`
              : `'${base}' is a spot symbol, set type to top_of_book_spot`,
        })
      }
    },
  ],
})
