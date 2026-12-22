import { TransportDependencies } from '@chainlink/external-adapter-framework/transports'
import { SubscriptionTransport } from '@chainlink/external-adapter-framework/transports/abstract/subscription'
import { BigNumber, ethers } from 'ethers'
import { EndpointContext } from '@chainlink/external-adapter-framework/adapter'
import { BaseEndpointTypes, inputParameters } from '../endpoint/crypto'
import fraxEthDualOracleAbi from '../abi/IFraxEthDualOracle.json'
import { TimestampedAdapterResponse, sleep } from '@chainlink/external-adapter-framework/util'

type ExchangeRateTransportTypes = BaseEndpointTypes
type RequestParams = typeof inputParameters.validated
type GetPricesResponse = {
  _isBadData: boolean
  _priceLow: BigNumber
  _priceHigh: BigNumber
}

export class ExchangeRateTransport extends SubscriptionTransport<ExchangeRateTransportTypes> {
  private provider!: ethers.providers.JsonRpcProvider
  private fraxEthPrice!: ethers.Contract

  async initialize(
    dependencies: TransportDependencies<ExchangeRateTransportTypes>,
    adapterSettings: ExchangeRateTransportTypes['Settings'],
    endpointName: string,
    transportName: string,
  ): Promise<void> {
    await super.initialize(dependencies, adapterSettings, endpointName, transportName)

    const { RPC_URL, CHAIN_ID, FRAX_ETH_PRICE_CONTRACT } = adapterSettings
    this.provider = new ethers.providers.JsonRpcProvider(RPC_URL, CHAIN_ID)
    this.fraxEthPrice = new ethers.Contract(
      FRAX_ETH_PRICE_CONTRACT,
      fraxEthDualOracleAbi,
      this.provider,
    )
  }

  getSubscriptionTtlFromConfig(adapterSettings: ExchangeRateTransportTypes['Settings']): number {
    return adapterSettings.WARMUP_SUBSCRIPTION_TTL
  }

  async backgroundHandler(
    context: EndpointContext<ExchangeRateTransportTypes>,
    entries: RequestParams[],
  ) {
    try {
      await Promise.all(
        entries.map(async (param) => await this.handleRequest(context.adapterSettings, param)),
      )
    } finally {
      await sleep(context.adapterSettings.BACKGROUND_EXECUTE_MS)
    }
  }

  async handleRequest(
    _adapterSettings: ExchangeRateTransportTypes['Settings'],
    param: RequestParams,
  ) {
    const providerDataRequestedUnixMs = Date.now()
    let response: TimestampedAdapterResponse

    try {
      const { _isBadData, _priceLow, _priceHigh } =
        (await this.fraxEthPrice.getPrices()) as GetPricesResponse

      if (_isBadData != false) {
        response = {
          statusCode: 502,
          errorMessage: 'Contract is reporting stale or bad data for getPrices.',
          timestamps: {
            providerDataRequestedUnixMs,
            providerDataReceivedUnixMs: Date.now(),
            providerIndicatedTimeUnixMs: undefined,
          },
        }
      } else {
        const price = param.priceType.toUpperCase() == 'HIGH' ? _priceHigh : _priceLow
        response = {
          data: {
            result: price.toString(),
          },
          result: price.toString(),
          timestamps: {
            providerDataRequestedUnixMs,
            providerDataReceivedUnixMs: Date.now(),
            providerIndicatedTimeUnixMs: undefined,
          },
        }
      }
    } catch (e) {
      const errorMessage = e instanceof Error ? e.message : 'Unknown error occurred'
      response = {
        statusCode: 502,
        errorMessage: `Failed to fetch frxETH exchange rate: ${errorMessage}`,
        timestamps: {
          providerDataRequestedUnixMs,
          providerDataReceivedUnixMs: Date.now(),
          providerIndicatedTimeUnixMs: undefined,
        },
      }
    }

    await this.responseCache.write(this.name, [
      {
        params: param,
        response: response as TimestampedAdapterResponse<ExchangeRateTransportTypes['Response']>,
      },
    ])
  }
}

export const exchangeRateTransport = new ExchangeRateTransport()
