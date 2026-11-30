import { EndpointContext } from '@chainlink/external-adapter-framework/adapter'
import { TransportDependencies } from '@chainlink/external-adapter-framework/transports'
import { SubscriptionTransport } from '@chainlink/external-adapter-framework/transports/abstract/subscription'
import { AdapterResponse, makeLogger, sleep } from '@chainlink/external-adapter-framework/util'
import { Requester } from '@chainlink/external-adapter-framework/util/requester'
import { AdapterError } from '@chainlink/external-adapter-framework/validation/error'
import { BaseEndpointTypes, inputParameters } from '../endpoint/positions'
import { TokenManager } from './auth'
import { fetchAllPositions } from './request'

const logger = makeLogger('PositionsTransport')

type RequestParams = typeof inputParameters.validated

type PositionsTransportTypes = BaseEndpointTypes

export class PositionsTransport extends SubscriptionTransport<PositionsTransportTypes> {
  requester!: Requester
  tokens!: TokenManager

  override async initialize(
    dependencies: TransportDependencies<PositionsTransportTypes>,
    adapterSettings: PositionsTransportTypes['Settings'],
    endpointName: string,
    transportName: string,
  ): Promise<void> {
    await super.initialize(dependencies, adapterSettings, endpointName, transportName)
    this.requester = dependencies.requester
    this.tokens = new TokenManager(this.requester, adapterSettings, endpointName, transportName)
  }

  async backgroundHandler(
    context: EndpointContext<PositionsTransportTypes>,
    entries: RequestParams[],
  ): Promise<void> {
    await Promise.all(entries.map(async (param) => this.handleRequest(context, param)))
    await sleep(context.adapterSettings.BACKGROUND_EXECUTE_MS_HTTP)
  }

  async handleRequest(
    context: EndpointContext<PositionsTransportTypes>,
    param: RequestParams,
  ): Promise<void> {
    let response: AdapterResponse<PositionsTransportTypes['Response']>
    try {
      response = await this.buildResponse(context, param)
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred'
      logger.error(errorMessage)
      response = {
        statusCode: (error as AdapterError)?.statusCode || 502,
        errorMessage,
        timestamps: {
          providerDataRequestedUnixMs: 0,
          providerDataReceivedUnixMs: 0,
          providerIndicatedTimeUnixMs: undefined,
        },
      }
    }
    await this.responseCache.write(this.name, [{ params: param, response }])
  }

  async buildResponse(
    context: EndpointContext<PositionsTransportTypes>,
    params: RequestParams,
  ): Promise<AdapterResponse<PositionsTransportTypes['Response']>> {
    const { portfolio, isin, agreementNumber } = params
    // The login is not part of the time that the positions GET takes.
    await this.tokens.getAccessToken()
    const providerDataRequestedUnixMs = Date.now()

    const positions = await fetchAllPositions(
      this.requester,
      context,
      this.name,
      this.tokens,
      portfolio,
      agreementNumber,
    )
    const providerDataReceivedUnixMs = Date.now()

    const [match, ...duplicates] = positions.filter((position) => position.isin === isin)
    if (!match) {
      throw new AdapterError({
        statusCode: 502,
        message: `No position found for ISIN ${isin} in portfolio ${portfolio}`,
      })
    }
    if (duplicates.length > 0) {
      throw new AdapterError({
        statusCode: 502,
        message: `More than one position matches ISIN ${isin} in portfolio ${portfolio}`,
      })
    }
    const { quantity } = match
    if (!Number.isFinite(quantity) || quantity < 0 || Number(quantity.toFixed(4)) !== quantity) {
      throw new AdapterError({
        statusCode: 502,
        message: `The provider returned an unusable quantity for ISIN ${isin}: ${quantity}`,
      })
    }

    return {
      statusCode: 200,
      result: quantity,
      data: {
        result: quantity,
        ripcord: false,
        ripcordAsInt: 0,
        aum: quantity,
        navPerShare: 0,
        navDate: 0,
      },
      timestamps: {
        providerDataRequestedUnixMs,
        providerDataReceivedUnixMs,
        providerIndicatedTimeUnixMs: undefined,
      },
    }
  }

  getSubscriptionTtlFromConfig(adapterSettings: PositionsTransportTypes['Settings']): number {
    return adapterSettings.WARMUP_SUBSCRIPTION_TTL
  }
}

export const httpTransport = new PositionsTransport()
