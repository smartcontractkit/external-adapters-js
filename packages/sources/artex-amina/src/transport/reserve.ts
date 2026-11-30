import { EndpointContext } from '@chainlink/external-adapter-framework/adapter'
import { TransportDependencies } from '@chainlink/external-adapter-framework/transports'
import { SubscriptionTransport } from '@chainlink/external-adapter-framework/transports/abstract/subscription'
import { AdapterResponse, makeLogger, sleep } from '@chainlink/external-adapter-framework/util'
import { Requester } from '@chainlink/external-adapter-framework/util/requester'
import { AdapterError } from '@chainlink/external-adapter-framework/validation/error'
import { BaseEndpointTypes, inputParameters } from '../endpoint/reserve'
import { TokenManager } from './auth'
import { fetchAllPositions } from './request'
import { validateAum } from './utils'

const logger = makeLogger('AminaReserveTransport')

type RequestParams = typeof inputParameters.validated

// The provider names a failure in the JSON body's title. A failure without a
// body is named by its status: the message of a failed HTTP client call can
// carry the request headers, and a positions request holds an access token.
const failureMessage = (error: AdapterError): string => {
  const body = error.errorResponse
  if (typeof body === 'string' && body) {
    return body
  }
  if (body && typeof body === 'object' && 'title' in body && typeof body.title === 'string') {
    return body.title
  }
  if (error.providerStatusCode) {
    return `The AMINA request failed with status code ${error.providerStatusCode}`
  }
  return error.message || 'Unknown error occurred'
}

class AminaReserveTransport extends SubscriptionTransport<BaseEndpointTypes> {
  requester!: Requester
  settings!: BaseEndpointTypes['Settings']
  endpointName!: string
  tokens!: TokenManager

  override async initialize(
    dependencies: TransportDependencies<BaseEndpointTypes>,
    adapterSettings: BaseEndpointTypes['Settings'],
    endpointName: string,
    transportName: string,
  ): Promise<void> {
    await super.initialize(dependencies, adapterSettings, endpointName, transportName)
    this.requester = dependencies.requester
    this.settings = adapterSettings
    this.endpointName = endpointName
    this.tokens = new TokenManager(this.requester, this.settings, this.endpointName, this.name)
  }

  async backgroundHandler(
    context: EndpointContext<BaseEndpointTypes>,
    entries: RequestParams[],
  ): Promise<void> {
    await Promise.all(entries.map(async (param) => this.handleRequest(context, param)))
    await sleep(context.adapterSettings.BACKGROUND_EXECUTE_MS_HTTP)
  }

  // The adapter keeps one token in production; a test starts from no token.
  resetToken(): void {
    this.tokens = new TokenManager(this.requester, this.settings, this.endpointName, this.name)
  }

  async handleRequest(
    context: EndpointContext<BaseEndpointTypes>,
    param: RequestParams,
  ): Promise<void> {
    let response: AdapterResponse<BaseEndpointTypes['Response']>
    try {
      response = await this._handleRequest(context, param)
    } catch (e) {
      const errorMessage = failureMessage(e as AdapterError)
      // The requester error carries the request config, and a positions request
      // holds an access token. Only a message that the adapter builds goes to
      // the log and to the response.
      logger.error(errorMessage)
      response = {
        statusCode: (e as AdapterError)?.statusCode || 502,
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

  async _handleRequest(
    context: EndpointContext<BaseEndpointTypes>,
    params: RequestParams,
  ): Promise<AdapterResponse<BaseEndpointTypes['Response']>> {
    await this.tokens.getAccessToken()
    const providerDataRequestedUnixMs = Date.now()
    const positions = await fetchAllPositions(
      this.requester,
      context,
      this.name,
      this.tokens,
      params.portfolio,
      params.agreementNumber,
    )
    const providerDataReceivedUnixMs = Date.now()

    const [match, ...duplicates] = positions.filter((position) => position.isin === params.isin)
    if (!match) {
      throw new AdapterError({
        statusCode: 502,
        message: `No position found for ISIN ${params.isin} in portfolio ${params.portfolio}`,
      })
    }
    if (duplicates.length > 0) {
      throw new AdapterError({
        statusCode: 502,
        message: `More than one position matches ISIN ${params.isin} in portfolio ${params.portfolio}`,
      })
    }

    // The provider's quantity is the aum as it is: a share count, not a value
    // in a currency, so the adapter applies no rate, scale or rounding.
    const result = validateAum(match.quantity, params.isin)

    return {
      statusCode: 200,
      result,
      data: {
        result,
        navPerShare: 0,
        navDate: 0,
        aum: result,
        ripcord: false,
        ripcordAsInt: 0,
      },
      timestamps: {
        providerDataRequestedUnixMs,
        providerDataReceivedUnixMs,
        providerIndicatedTimeUnixMs: undefined,
      },
    }
  }

  getSubscriptionTtlFromConfig(adapterSettings: BaseEndpointTypes['Settings']): number {
    return adapterSettings.WARMUP_SUBSCRIPTION_TTL
  }
}

export const httpTransport = new AminaReserveTransport()
