import { AdapterEndpoint } from '@chainlink/external-adapter-framework/adapter'
import { stockEndpointInputParametersDefinition } from '@chainlink/external-adapter-framework/adapter/stock'
import { TransportRoutes } from '@chainlink/external-adapter-framework/transports'
import { InputParameters } from '@chainlink/external-adapter-framework/validation'
import { config } from '../config'
import { StockQuotesWebSocketTransport } from '../transport/stock_quotes'

export const inputParameters = new InputParameters(stockEndpointInputParametersDefinition, [
  {
    base: '3690-HKD:SPOT',
  },
])

export type BaseEndpointTypes = {
  Parameters: typeof inputParameters.definition
  Response: {
    Result: null
    Data: {
      mid_price: number
      bid_price: number
      ask_price: number
      bid_volume: 0
      ask_volume: 0
      ingress_ts_iso: string
    }
  }
  Settings: typeof config.settings
}

const asianSymbolRegexp = /^\w+-\w\w\w:SPOT$/
const koreanSymbolRegexp = /-KRW:SPOT$/i

const getRegionFromSymbol = (symbol: string): 'asia' | 'us' | 'krw' => {
  if (asianSymbolRegexp.test(symbol.toUpperCase())) {
    if (koreanSymbolRegexp.test(symbol)) {
      return 'krw'
    }
    return 'asia'
  }
  return 'us'
}

export const endpoint = new AdapterEndpoint({
  name: 'stock_quotes',
  aliases: ['stock'],
  transportRoutes: new TransportRoutes<BaseEndpointTypes>()
    .register('asia', new StockQuotesWebSocketTransport('asia'))
    .register('krw', new StockQuotesWebSocketTransport('krw'))
    .register('us', new StockQuotesWebSocketTransport('us')),
  customRouter: (req, _adapterConfig) => {
    const { base } = req.requestContext.data
    return getRegionFromSymbol(base)
  },
  customInputValidation: (request, settings): undefined => {
    const params = request.requestContext.data
    const region = getRegionFromSymbol(params.base)
    settings.REGION_WS_API_ENDPOINT.get(region)
    settings.REGION_API_KEY.get(region)
    return
  },
  inputParameters,
})
