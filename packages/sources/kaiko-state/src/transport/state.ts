import { EndpointContext } from '@chainlink/external-adapter-framework/adapter'
import { TransportDependencies } from '@chainlink/external-adapter-framework/transports'
import { SubscriptionTransport } from '@chainlink/external-adapter-framework/transports/abstract/subscription'
import { makeLogger, sleep } from '@chainlink/external-adapter-framework/util'
import { BaseEndpointTypes } from '../endpoint/state'

import { ClientReadableStream, ServiceError } from '@grpc/grpc-js'
import { backOff } from 'exponential-backoff'
import { BehaviorSubject, distinctUntilChanged, fromEvent, merge, switchMap } from 'rxjs'
import { generateCreds, getProviderIndicatedTimeUnixMs } from './utils'

import { StreamAggregatedStatePriceServiceV1Client } from '@kaiko-data/sdk-node/sdk/sdk_grpc_pb'
import { StreamAggregatedStatePriceRequestV1 } from '@kaiko-data/sdk-node/sdk/stream/aggregated_state_price_v1/request_pb'
import { StreamAggregatedStatePriceResponseV1 } from '@kaiko-data/sdk-node/sdk/stream/aggregated_state_price_v1/response_pb'

const logger = makeLogger('KaikoStateTransport')

export type KaikoStateTransportTypes = BaseEndpointTypes

export class KaikoStateTransport extends SubscriptionTransport<KaikoStateTransportTypes> {
  private resubscribeAttempt = 0

  async initialize(
    dependencies: TransportDependencies<KaikoStateTransportTypes>,
    adapterSettings: KaikoStateTransportTypes['Settings'],
    endpointName: string,
    transportName: string,
  ): Promise<void> {
    await super.initialize(dependencies, adapterSettings, endpointName, transportName)
    void this._start(adapterSettings.API_ENDPOINT, adapterSettings.API_KEY).catch((error) => {
      logger.error({ msg: 'Failed to start kaiko state stream', error })
    })
  }

  private nextResubscribeDelayMs(): number {
    const delay = Math.min(30_000, 100 * 2 ** Math.min(this.resubscribeAttempt, 8))
    this.resubscribeAttempt += 1
    return delay
  }

  private async openStream(
    client: StreamAggregatedStatePriceServiceV1Client,
    request: StreamAggregatedStatePriceRequestV1,
  ): Promise<ClientReadableStream<StreamAggregatedStatePriceResponseV1>> {
    let stream: ClientReadableStream<StreamAggregatedStatePriceResponseV1> | undefined
    while (!stream) {
      try {
        stream = await this._subscribe(client, request)
      } catch (error) {
        const delay = this.nextResubscribeDelayMs()
        logger.error({ msg: 'Failed to subscribe to kaiko state stream; retrying', delay, error })
        await sleep(delay)
      }
    }
    return stream
  }

  async _start(endpoint: string, apiKey: string) {
    const client = new StreamAggregatedStatePriceServiceV1Client(endpoint, generateCreds(apiKey))
    const request = new StreamAggregatedStatePriceRequestV1()
    request.setAssetsList(['*'])

    const sub = new BehaviorSubject<ClientReadableStream<StreamAggregatedStatePriceResponseV1>>(
      await this.openStream(client, request),
    )

    sub
      .pipe(
        distinctUntilChanged(), // avoid looping when subscription is updated
        switchMap((e) => merge(fromEvent(e, 'end'), fromEvent(e, 'error'))), // react to end or error
        switchMap(async () => {
          const delay = this.nextResubscribeDelayMs()
          logger.info(`Resubscribing after end/error of stream in ${delay}ms`)
          await sleep(delay)
          return this.openStream(client, request)
        }), // resubscribe with capped exponential backoff after stream ends or errors
      )
      .subscribe(sub) // trigger next listens
  }

  async _subscribe(
    client: StreamAggregatedStatePriceServiceV1Client,
    request: StreamAggregatedStatePriceRequestV1,
  ) {
    const providerDataRequestedUnixMs = Date.now()

    const subscription = await backOff<ClientReadableStream<StreamAggregatedStatePriceResponseV1>>(
      () =>
        new Promise((resolve, reject) => {
          try {
            resolve(client.subscribe(request))
          } catch (e) {
            reject(e)
          }
        }),
      {
        jitter: 'full',
        numOfAttempts: 10,
        startingDelay: 100, //ms
      },
    )

    subscription.on('data', (response: StreamAggregatedStatePriceResponseV1) => {
      this.resubscribeAttempt = 0
      const cacheData = []

      if (response.getAggregatedPriceLst().length > 0) {
        const quote =
          response.getLstQuote().toUpperCase() == 'WETH'
            ? 'ETH'
            : response.getLstQuote().toUpperCase() == 'WBTC'
            ? 'BTC'
            : response.getLstQuote()
        cacheData.push(
          this._generateResponse(
            quote,
            response.getAggregatedPriceLst(),
            providerDataRequestedUnixMs,
            response,
          ),
        )
      }
      if (response.getAggregatedPriceUsd().length > 0) {
        cacheData.push(
          this._generateResponse(
            'USD',
            response.getAggregatedPriceUsd(),
            providerDataRequestedUnixMs,
            response,
          ),
        )
      }

      if (cacheData.length > 0) {
        void this.responseCache.write(this.name, cacheData).catch((error) => {
          logger.error({ msg: 'Failed to write kaiko state data to cache', error })
        })
      }
    })

    subscription.on('end', () => {
      logger.info('Stream ended')
    })

    subscription.on('error', (error: ServiceError) => {
      logger.error(error)
    })

    logger.info('Stream started')

    return subscription
  }

  _generateResponse(
    quote: string,
    price: string,
    providerDataRequestedUnixMs: number,
    response: StreamAggregatedStatePriceResponseV1,
  ) {
    return {
      params: {
        base: response.getBase().toUpperCase(),
        quote: quote.toUpperCase(),
      },
      response: {
        data: {
          result: Number(price),
        },
        statusCode: 200,
        result: Number(price),
        timestamps: {
          providerDataRequestedUnixMs: providerDataRequestedUnixMs,
          providerDataReceivedUnixMs: Date.now(),
          providerIndicatedTimeUnixMs: getProviderIndicatedTimeUnixMs(response),
        },
      },
    }
  }

  async backgroundHandler(context: EndpointContext<KaikoStateTransportTypes>) {
    await sleep(context.adapterSettings.BACKGROUND_EXECUTE_MS)
  }

  getSubscriptionTtlFromConfig(adapterSettings: KaikoStateTransportTypes['Settings']): number {
    return adapterSettings.WARMUP_SUBSCRIPTION_TTL
  }
}

export const kaikoStateTransport = new KaikoStateTransport()
