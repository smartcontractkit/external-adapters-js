import { AdapterResponse } from '@chainlink/external-adapter-framework/util'
import { JsonRpcProvider } from 'ethers'
import { BaseEndpointTypes, inputParameters } from '../endpoint/coinbase'
import { calculatePrice } from '../price/coinbasePrice'
import { SmoothedPriceTransport } from './common'

type RequestParams = typeof inputParameters.validated

export class CoinbaseTransport extends SmoothedPriceTransport<BaseEndpointTypes> {
  provider?: JsonRpcProvider

  async _handleRequest(
    param: RequestParams,
  ): Promise<Record<string, AdapterResponse<BaseEndpointTypes['Response']>>> {
    if (!this.provider) {
      this.provider = new JsonRpcProvider(
        this.config.BASE_NETWORK_RPC_URL.get('mainnet'),
        this.config.BASE_NETWORK_CHAIN_ID.get('mainnet'),
      )
    }

    const providerDataRequestedUnixMs = Date.now()

    const results = await calculatePrice({
      ...param,
      provider: this.provider,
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

export const coinbaseTransport = new CoinbaseTransport()
