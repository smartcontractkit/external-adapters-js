import { EndpointContext } from '@chainlink/external-adapter-framework/adapter'
import { TransportDependencies } from '@chainlink/external-adapter-framework/transports'
import {
  StreamingTransport,
  SubscriptionDeltas,
} from '@chainlink/external-adapter-framework/transports/abstract/streaming'
import { makeLogger, sleep } from '@chainlink/external-adapter-framework/util'
import { TypeFromDefinition } from '@chainlink/external-adapter-framework/validation/input-params'
import { io, Socket } from 'socket.io-client'
import { config } from '../config'
import { BaseEndpointTypes } from '../endpoint/price'

const logger = makeLogger('SocketIOTransport')

interface ResponseItem {
  id: string
  baseSymbol: string
  quoteSymbol: string
  processTimestamp: number
  processBlockChainId: string
  processBlockNumber: number
  processBlockTimestamp: number
  aggregatedLast7DaysBaseVolume: number
  price: number
  aggregatedMarketDepthMinusOnePercentUsdAmount: number
  aggregatedMarketDepthPlusOnePercentUsdAmount: number
  aggregatedMarketDepthUsdAmount: number
  aggregatedLast7DaysUsdVolume: number
}

type ResponseSchema = ResponseItem[]

export type SocketIOTransportTypes = BaseEndpointTypes & {
  Provider: {
    RequestBody: never
    ResponseBody: any
  }
}

const getSetDelta = (original: Set<string>, toRemove: Set<string>): string[] => {
  const delta: string[] = []
  for (const item of original) {
    if (!toRemove.has(item)) {
      delta.push(item)
    }
  }
  return delta
}

class TimeoutError extends Error {}

export class SocketIOTransport extends StreamingTransport<SocketIOTransportTypes> {
  socket?: Socket = undefined
  confirmedSubscriptions: Set<string> | undefined = new Set()
  private lastMessageReceivedAt = 0
  private disconnectedAt?: number

  constructor() {
    super()
  }

  private resetSocket(): void {
    const socket = this.socket
    this.socket = undefined
    this.confirmedSubscriptions = undefined
    this.disconnectedAt = undefined
    if (!socket) {
      return
    }
    try {
      if (typeof socket.removeAllListeners === 'function') {
        socket.removeAllListeners()
      }
      if (typeof socket.disconnect === 'function') {
        socket.disconnect()
      }
      if (typeof socket.close === 'function') {
        socket.close()
      }
    } catch (error) {
      logger.warn({ msg: 'Error while resetting socket', error })
    }
  }

  override async initialize(
    dependencies: TransportDependencies<SocketIOTransportTypes>,
    settings: typeof config.settings,
    endpointName: string,
    name: string,
  ): Promise<void> {
    super.initialize(dependencies, settings, endpointName, name)
  }

  establishWsConnection(adaptersettings: typeof config.settings): Socket {
    return io(adaptersettings.WS_API_ENDPOINT, {
      auth: {
        apiKey: adaptersettings.API_KEY,
      },
    })
  }

  async parseResponseData(
    providerDataStreamEstablishedTime: number,
    data: ResponseSchema,
  ): Promise<void> {
    await Promise.all(
      data.map(async (row) => {
        await this.responseCache.write(this.name, [
          {
            params: {
              base: row.baseSymbol,
              quote: row.quoteSymbol,
            },
            response: {
              data: {
                result: row.price,
              },
              result: row.price,
              timestamps: {
                providerDataStreamEstablishedUnixMs: providerDataStreamEstablishedTime,
                providerDataReceivedUnixMs: Date.now(),
                providerIndicatedTimeUnixMs: row.processTimestamp * 1000,
              },
            },
          },
        ])
      }),
    )
  }

  async emitAndUpdateConfirmedSubscriptions(
    context: EndpointContext<SocketIOTransportTypes>,
    event: string,
    subscriptions: string[],
  ): Promise<void> {
    type SubscribeResponse = { status: string; subscriptionsAfterUpdate: string[] }

    // We block on getting the confirmed subscriptions to avoid race
    // conditions between concurrent subscription updates.
    // So we need to timeout to avoid blocking all progress or keeping a race
    // condition if the background execute loop times out and continues.
    let timeoutId: NodeJS.Timeout | undefined
    const timeoutPromise = new Promise<SubscribeResponse>((_, reject) => {
      timeoutId = setTimeout(() => {
        reject(new TimeoutError('Timed out waiting for subscription confirmation'))
      }, context.adapterSettings.API_TIMEOUT)
    })

    const subscribePromise = new Promise<SubscribeResponse>((resolve, reject) => {
      this.socket!.emit(event, subscriptions, (response: SubscribeResponse) => {
        if (response.status === 'ok') {
          logger.info({
            msg: 'Subscription update successful:',
            response,
          })
          // Don't update confirmedSubscriptions here in case the request
          // has already timed out.
          resolve(response)
        } else {
          logger.error({ msg: 'Subscription update failed:', response })
          reject(response)
        }
      })
    })

    try {
      const response: SubscribeResponse = await Promise.race([subscribePromise, timeoutPromise])
      this.confirmedSubscriptions = new Set(
        response.subscriptionsAfterUpdate.map((sub) => sub.toUpperCase()),
      )
    } catch (error) {
      // We can't be sure if the update was made, so we make sure we fetch
      // subscriptions again by clearing confirmedSubscriptions.
      this.confirmedSubscriptions = undefined

      if (error instanceof TimeoutError) {
        logger.error({ msg: error.message, subscriptions })
      }
      throw error
    } finally {
      if (timeoutId) {
        clearTimeout(timeoutId)
      }
    }
  }

  addSubscriptions(
    context: EndpointContext<SocketIOTransportTypes>,
    subscriptions: string[],
  ): Promise<void> {
    return this.emitAndUpdateConfirmedSubscriptions(context, 'subscribe', subscriptions)
  }

  removeSubscriptions(
    context: EndpointContext<SocketIOTransportTypes>,
    subscriptions: string[],
  ): Promise<void> {
    return this.emitAndUpdateConfirmedSubscriptions(context, 'unsubscribe', subscriptions)
  }

  async reconcileSubscriptions(
    context: EndpointContext<SocketIOTransportTypes>,
    subscriptions: SubscriptionDeltas<TypeFromDefinition<SocketIOTransportTypes['Parameters']>>,
  ) {
    if (this.confirmedSubscriptions === undefined) {
      // Subscribe to get the current subscriptions in the response.
      await this.addSubscriptions(context, [])
    }
    if (this.confirmedSubscriptions === undefined) {
      logger.error('Unable to get current subscriptions')
      return
    }

    const desiredSubscriptions = new Set(
      subscriptions.desired.map((sub) => `${sub.base}/${sub.quote}`.toUpperCase()),
    )

    const toAdd = getSetDelta(desiredSubscriptions, this.confirmedSubscriptions)
    const toRemove = getSetDelta(this.confirmedSubscriptions, desiredSubscriptions)

    if (toAdd.length > 0 || toRemove.length > 0) {
      logger.info({
        msg: 'Changing subscriptions',
        subscriptions,
        confirmedSubscriptions: Array.from(this.confirmedSubscriptions),
        toAdd,
        toRemove,
      })
    }

    if (toAdd.length > 0) {
      // Avoid updating subscriptions in parallel to avoid a race condition
      // between responses updating confirmedSubscriptions.
      await this.addSubscriptions(context, toAdd)
    }

    if (toRemove.length > 0) {
      await this.removeSubscriptions(context, toRemove)
    }
  }

  async streamHandler(
    context: EndpointContext<SocketIOTransportTypes>,
    subscriptions: SubscriptionDeltas<TypeFromDefinition<SocketIOTransportTypes['Parameters']>>,
  ): Promise<void> {
    let providerDataStreamEstablishedTime: number
    const unresponsiveTtl = context.adapterSettings.WS_SUBSCRIPTION_UNRESPONSIVE_TTL ?? 120_000

    if (this.socket && this.socket.connected === false) {
      const disconnectedFor = this.disconnectedAt ? Date.now() - this.disconnectedAt : 0
      // Socket.IO does not auto-reconnect after a server-side disconnect. If the socket has
      // given up (or has been disconnected for longer than the liveness TTL), replace it.
      if (this.socket.active === false || disconnectedFor > unresponsiveTtl) {
        logger.warn({
          msg: 'Socket remained disconnected; replacing connection',
          disconnectedFor,
          active: this.socket.active,
        })
        this.resetSocket()
      }
    } else if (
      this.socket?.connected === true &&
      this.lastMessageReceivedAt > 0 &&
      Date.now() - this.lastMessageReceivedAt > unresponsiveTtl
    ) {
      logger.warn({
        msg: 'Socket stopped delivering data; reconnecting',
        silentForMs: Date.now() - this.lastMessageReceivedAt,
      })
      this.resetSocket()
    }

    if (this.socket === undefined) {
      logger.info('Establish connection')
      this.socket = this.establishWsConnection(config.settings)
      providerDataStreamEstablishedTime = Date.now()
      this.lastMessageReceivedAt = providerDataStreamEstablishedTime
      this.disconnectedAt = undefined

      this.socket.on('connect', () => {
        logger.info({ msg: 'Connection open' })
        this.confirmedSubscriptions = new Set<string>()
        this.disconnectedAt = undefined
        this.lastMessageReceivedAt = Date.now()
      })

      this.socket.on('disconnect', (reason, details) => {
        logger.info({ msg: 'Connection closed', reason, details })
        this.disconnectedAt = Date.now()
        this.confirmedSubscriptions = undefined
        // For a server-initiated disconnect Socket.IO sets active=false and will not reconnect.
        if (reason === 'io server disconnect' || this.socket?.active === false) {
          this.resetSocket()
        }
      })

      this.socket.on('connect_error', (error) => {
        if (this.socket?.active === false) {
          logger.error(error.message)
          this.resetSocket()
        } else {
          logger.info('temporary failure, the socket will automatically try to reconnect')
        }
      })

      this.socket.on('initial_token_states', (data) => {
        this.lastMessageReceivedAt = Date.now()
        logger.debug('received initial data:', data)
        void this.parseResponseData(providerDataStreamEstablishedTime, data).catch((error) =>
          logger.error({ msg: 'Failed to process initial token states', error }),
        )
      })

      this.socket.on('new_token_states', (data) => {
        this.lastMessageReceivedAt = Date.now()
        void this.parseResponseData(providerDataStreamEstablishedTime, data).catch((error) =>
          logger.error({ msg: 'Failed to process new token states', error }),
        )
      })
    } else {
      // Await to avoid race conditions with future updates.
      await this.reconcileSubscriptions(context, subscriptions)
    }

    // The background execute loop no longer sleeps between executions, so we have to do it here
    logger.trace(
      `Socket handler complete, sleeping for ${context.adapterSettings.BACKGROUND_EXECUTE_MS_SSE}ms...`,
    )
    await sleep(context.adapterSettings.BACKGROUND_EXECUTE_MS_SSE)

    return
  }

  getSubscriptionTtlFromConfig(adapterSettings: typeof config.settings): number {
    return adapterSettings.WARMUP_SUBSCRIPTION_TTL
  }
}

export const socketioTransport = new SocketIOTransport()
