import { NumericResultEndpoint } from '@chainlink/external-adapter-framework/adapter'
import { TransportRoutes } from '@chainlink/external-adapter-framework/transports'
import {
  SingleNumberResultResponse,
  TimestampedProviderResult,
} from '@chainlink/external-adapter-framework/util'
import { config } from '../config'
import overrides from '../config/overrides.json'
import { buildDxFeedHttpTransport } from '../transport/price-http'
import { transport as wsTransport } from '../transport/price-ws'
import { inputParameters, validateWsEnvVars } from './utils'

export type BaseEndpointTypes = {
  Parameters: typeof inputParameters.definition
  Settings: typeof config.settings
  Response: SingleNumberResultResponse
}

class DxFeedPriceEndpoint extends NumericResultEndpoint<BaseEndpointTypes> {
  /**
   * A price is positive. The WebSocket transport rejects a bad record before
   * it reaches the cache; the REST fallback has no such check, so the rule
   * runs here for both routes. A provider error response passes through.
   */
  protected override resultValidator(
    result: TimestampedProviderResult<BaseEndpointTypes>,
  ): TimestampedProviderResult<BaseEndpointTypes> {
    if ('errorMessage' in result.response) {
      return result
    }
    const value = result.response.result
    if (!Number.isFinite(value) || value <= 0) {
      return {
        params: result.params,
        response: {
          statusCode: 502,
          errorMessage: 'Price is invalid.',
          timestamps: result.response.timestamps,
        },
      }
    }
    return result
  }
}

export const endpoint = new DxFeedPriceEndpoint({
  name: 'price',
  aliases: ['crypto', 'stock', 'forex', 'commodities'],
  transportRoutes: new TransportRoutes<BaseEndpointTypes>()
    .register('ws', wsTransport)
    .register('rest', buildDxFeedHttpTransport()),
  defaultTransport: 'rest',
  inputParameters,
  overrides: overrides.dxfeed,
  acceptZeroValue: false,
  customInputValidation: (req, settings) => {
    if (req.requestContext.transportName === 'ws') {
      return validateWsEnvVars(settings)
    }
    return
  },
})
