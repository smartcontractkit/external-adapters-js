import { AdapterResponse } from '@chainlink/external-adapter-framework/util'
import { BaseEndpointTypes, inputParameters } from '../endpoint/robinhood'
import { issuers } from '../issuers'
import { ChainProviders } from '../lib/chains'
import { calculatePrice } from '../price/robinhoodPrice'
import { SmoothedPriceTransport } from './common'

type RequestParams = typeof inputParameters.validated

export class RobinhoodTransport extends SmoothedPriceTransport<BaseEndpointTypes> {
  providers = new ChainProviders()

  async _handleRequest(
    param: RequestParams,
  ): Promise<Record<string, AdapterResponse<BaseEndpointTypes['Response']>>> {
    const providerDataRequestedUnixMs = Date.now()

    const results = await calculatePrice({
      ...param,
      provider: this.providers.get(issuers.robinhood.chain(this.config, param)),
      url: this.getDataEngineUrl(),
      tradingHoursUrl: this.getTradingHoursUrl(),
      requester: this.requester,
      streamMaxAgeSeconds: this.streamMaxAgeSeconds,
      sessionStartGatingEnabled: this.sessionStartGatingEnabled,
      allowMarketSessionOverride: this.allowMarketSessionOverride,
      sessionScheduleCacheTtlMs: this.sessionScheduleCacheTtlMs,
    })

    return Object.fromEntries(
      results.map((r) => [
        r.smoother.smoother,
        {
          data: r,
          statusCode: 200,
          result: r.result,
          timestamps: {
            providerDataRequestedUnixMs,
            providerDataReceivedUnixMs: Date.now(),
            providerIndicatedTimeUnixMs: undefined,
          },
        },
      ]),
    )
  }
}

export const robinhoodTransport = new RobinhoodTransport()
