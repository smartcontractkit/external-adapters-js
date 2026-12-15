import { EndpointContext } from '@chainlink/external-adapter-framework/adapter'
import { calculateHttpRequestKey } from '@chainlink/external-adapter-framework/cache'
import { TransportDependencies } from '@chainlink/external-adapter-framework/transports'
import { SubscriptionTransport } from '@chainlink/external-adapter-framework/transports/abstract/subscription'
import { AdapterResponse, makeLogger, sleep } from '@chainlink/external-adapter-framework/util'
import { Requester } from '@chainlink/external-adapter-framework/util/requester'
import { AdapterInputError } from '@chainlink/external-adapter-framework/validation/error'
import { BaseEndpointTypes, LegFetch, LegResult, SOURCES, inputParameters } from '../endpoint/price'
import { fetchCantor } from './cantor'
import { fetchAts } from './figure'

const logger = makeLogger('FigureAbsPriceTransport')

type RequestParams = typeof inputParameters.validated

// Params are optional in the schema; customInputValidation guarantees them for the enabled sources
const required = <T>(value: T | undefined, name: string): T => {
  if (value === undefined || value === '')
    throw new AdapterInputError({ statusCode: 400, message: `'${name}' is required` })
  return value
}

export class PriceTransport extends SubscriptionTransport<BaseEndpointTypes> {
  settings!: BaseEndpointTypes['Settings']
  requester!: Requester
  endpointName!: string

  async initialize(
    dependencies: TransportDependencies<BaseEndpointTypes>,
    adapterSettings: BaseEndpointTypes['Settings'],
    endpointName: string,
    transportName: string,
  ): Promise<void> {
    await super.initialize(dependencies, adapterSettings, endpointName, transportName)
    this.settings = adapterSettings
    this.requester = dependencies.requester
    this.endpointName = endpointName
  }

  async backgroundHandler(context: EndpointContext<BaseEndpointTypes>, entries: RequestParams[]) {
    await Promise.all(entries.map((param) => this.handleRequest(param)))
    await sleep(context.adapterSettings.BACKGROUND_EXECUTE_MS)
  }

  async handleRequest(param: RequestParams) {
    let response: AdapterResponse<BaseEndpointTypes['Response']>
    try {
      response = await this._handleRequest(param)
    } catch (e: unknown) {
      const errorMessage = e instanceof Error ? e.message : 'Unknown error occurred'
      logger.error(e, errorMessage)
      response = {
        statusCode: (e as AdapterInputError)?.statusCode || 502,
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
    param: RequestParams,
  ): Promise<AdapterResponse<BaseEndpointTypes['Response']>> {
    const fetchers: Record<(typeof SOURCES)[number], () => Promise<LegFetch>> = {
      cantor: () =>
        fetchCantor(this.requester, (data) => this.cacheKey(data), this.settings, {
          coupon: required(param.coupon, 'coupon'),
          unitFace: param.unitFace,
        }),
      figureAts: () =>
        fetchAts(this.requester, (data) => this.cacheKey(data), this.settings, {
          figureMarket: required(param.figureMarket, 'figureMarket'),
        }),
    }
    const legsToRun = SOURCES.filter((id) => param.enabledSources.includes(id)).map(
      (id) => [id, fetchers[id]] as const,
    )

    // A failed leg result becomes `{ error }` so the other leg can still win
    // and error is shown in per-leg response breakdown
    const fetched = await Promise.all(
      legsToRun.map(async ([id, fetchLeg]) => {
        const result = await fetchLeg().catch((e): LegFetch => {
          const error = e instanceof Error ? e.message : String(e)
          logger.trace(`Leg ${id} failed: ${error}`)
          return { leg: { error } }
        })
        return [id, result] as const
      }),
    )
    const legs: Record<string, LegResult> = Object.fromEntries(
      fetched.map(([id, { leg }]) => [id, leg]),
    )

    const live = fetched.flatMap(([id, { leg, timestamps }]) =>
      'dirty' in leg && timestamps ? [{ id, leg, timestamps }] : [],
    )
    if (live.length === 0) {
      throw new Error(`No source produced a price: ${JSON.stringify(legs)}`)
    }
    const best = live.reduce((a, b) => (b.leg.dirty > a.leg.dirty ? b : a))

    if (new Set(live.map(({ leg }) => leg.timestampMs)).size > 1) {
      const now = Date.now()
      const ages = live.map(({ id, leg }) => `${id}=${now - (leg.timestampMs ?? now)}ms`)
      logger.debug(`Legs have different data ages: ${ages.join(', ')}`)
    }

    const result = best.leg.dirty
    return {
      result,
      data: {
        result,
        selectedSource: best.id,
        legs,
      },
      statusCode: 200,
      timestamps: {
        // Timing of the request that produced the winning price
        providerDataRequestedUnixMs: best.timestamps.providerDataRequestedUnixMs,
        providerDataReceivedUnixMs: best.timestamps.providerDataReceivedUnixMs,
        providerIndicatedTimeUnixMs: best.leg.timestampMs,
      },
    }
  }

  private cacheKey(data: Record<string, unknown>) {
    return calculateHttpRequestKey<BaseEndpointTypes>({
      context: {
        adapterSettings: this.settings,
        inputParameters,
        endpointName: this.endpointName,
      },
      data,
      transportName: this.name,
    })
  }

  getSubscriptionTtlFromConfig(adapterSettings: BaseEndpointTypes['Settings']): number {
    return adapterSettings.WARMUP_SUBSCRIPTION_TTL
  }
}

export const priceTransport = new PriceTransport()
