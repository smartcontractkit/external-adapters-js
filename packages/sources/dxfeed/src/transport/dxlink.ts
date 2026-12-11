import { metrics } from '@chainlink/external-adapter-framework/metrics'
import { TransportGenerics } from '@chainlink/external-adapter-framework/transports'
import { SubscriptionDeltas } from '@chainlink/external-adapter-framework/transports/abstract/streaming'
import {
  WebSocket,
  WebSocketTransport,
} from '@chainlink/external-adapter-framework/transports/websocket'
import {
  makeLogger,
  ProviderResult,
  splitArrayIntoChunks,
} from '@chainlink/external-adapter-framework/util'
import { TypeFromDefinition } from '@chainlink/external-adapter-framework/validation/input-params'
import type { config } from '../config'
import { parseNumber } from './utils'

const logger = makeLogger('DxLinkTransport')

const CONTROL_CHANNEL = 0
const FEED_CHANNEL = 1
const COMPACT = 'COMPACT'
const TIMEOUT_ERROR = 'TIMEOUT'

const SETUP_MESSAGE = {
  type: 'SETUP',
  channel: CONTROL_CHANNEL,
  version: '0.1-js/1.0.0',
  keepaliveTimeout: 60,
  acceptKeepaliveTimeout: 60,
}

const CHANNEL_REQUEST_MESSAGE = {
  type: 'CHANNEL_REQUEST',
  channel: FEED_CHANNEL,
  service: 'FEED',
  parameters: { contract: 'AUTO' },
}

const TRADE_FIELDS = [
  'eventType',
  'eventSymbol',
  'time',
  'price',
  'size',
  'sequence',
  'exchangeCode',
  'change',
  'dayVolume',
  'dayTurnover',
  'tickDirection',
  'extendedTradingHours',
]

// The Quote event has no single time field; the provider publishes the two
// sides' times instead.
const EVENT_FIELDS = {
  Quote: [
    'eventType',
    'eventSymbol',
    'eventTime',
    'bidTime',
    'askTime',
    'bidPrice',
    'askPrice',
    'bidSize',
    'askSize',
    'bidExchangeCode',
    'askExchangeCode',
  ],
  Trade: TRADE_FIELDS,
  TradeETH: TRADE_FIELDS,
}

export type DxLinkEventType = keyof typeof EVENT_FIELDS

export type DxLinkEvent = {
  eventType: DxLinkEventType
  eventSymbol: string
  [field: string]: unknown
}

type DxLinkMessage = {
  type: string
  channel: number
  eventFields?: Record<string, string[]>
  dataFormat?: string
  data?: unknown[]
  error?: string
  message?: string
  state?: string
}

type BaseTransportTypes = {
  Parameters: TransportGenerics['Parameters']
  Response: TransportGenerics['Response']
  Settings: typeof config.settings
}

export type DxLinkTransportTypes<T extends BaseTransportTypes> = T & {
  Provider: { WsMessage: DxLinkMessage }
}

type HandshakeStage = 'setup' | 'channel' | 'feed'

const feedSetupMessage = (eventTypes: DxLinkEventType[]) => ({
  type: 'FEED_SETUP',
  channel: FEED_CHANNEL,
  acceptAggregationPeriod: 1,
  acceptDataFormat: COMPACT,
  acceptEventFields: Object.fromEntries(eventTypes.map((type) => [type, EVENT_FIELDS[type]])),
})

const parseMessage = (data: WebSocket.Data): DxLinkMessage | undefined => {
  try {
    return JSON.parse(data.toString()) as DxLinkMessage
  } catch {
    return undefined
  }
}

/**
 * The event layouts that a FEED_CONFIG announces. A type with an empty or
 * non-list layout is not part of the map, so the previous layout for that type
 * stays in force.
 */
const announcedFields = (message: DxLinkMessage): Map<string, string[]> => {
  const fields = new Map<string, string[]>()
  Object.entries(message.eventFields ?? {}).forEach(([eventType, list]) => {
    if (Array.isArray(list) && list.length > 0) {
      fields.set(eventType, list)
    }
  })
  return fields
}

/**
 * The dxLink handshake: SETUP, CHANNEL_REQUEST, FEED_SETUP, then the first
 * COMPACT FEED_CONFIG marks the connection ready. The provider sends per-type
 * FEED_CONFIGs after the subscriptions, so readiness does not wait for them.
 */
class HandshakeGate {
  readonly done: Promise<Map<string, string[]>>
  private stage: HandshakeStage = 'setup'
  private settled = false
  private timer?: NodeJS.Timeout
  private resolveDone!: (fields: Map<string, string[]>) => void
  private rejectDone!: (error: Error) => void
  private readonly onClose = () => this.fail(new Error('dxLink connection closed during handshake'))
  private readonly onMessage = (event: WebSocket.MessageEvent) => this.handleMessage(event)

  constructor(
    private readonly connection: WebSocket,
    private readonly eventTypes: DxLinkEventType[],
    timeoutMs: number,
  ) {
    this.done = new Promise<Map<string, string[]>>((resolve, reject) => {
      this.resolveDone = resolve
      this.rejectDone = reject
    })
    this.connection.addEventListener('message', this.onMessage)
    this.connection.addEventListener('close', this.onClose)
    this.timer = setTimeout(() => this.fail(new Error('dxLink handshake timed out')), timeoutMs)
    this.send(SETUP_MESSAGE)
  }

  private handleMessage(event: WebSocket.MessageEvent): void {
    const message = parseMessage(event.data)
    if (!message) {
      return
    }
    switch (message.type) {
      case 'ERROR':
        this.fail(new Error(`dxLink handshake failed: ${message.error} ${message.message}`))
        return
      case 'AUTH_STATE':
        if (message.state === 'UNAUTHORIZED') {
          this.fail(new Error('dxLink handshake unauthorized'))
        }
        return
      case 'SETUP':
        if (this.stage === 'setup') {
          this.stage = 'channel'
          this.send(CHANNEL_REQUEST_MESSAGE)
        }
        return
      case 'CHANNEL_OPENED':
        if (this.stage === 'channel' && message.channel === FEED_CHANNEL) {
          this.stage = 'feed'
          this.send(feedSetupMessage(this.eventTypes))
        }
        return
      case 'FEED_CONFIG':
        if (this.stage !== 'feed' || message.channel !== FEED_CHANNEL) {
          return
        }
        if (message.dataFormat !== COMPACT) {
          this.fail(new Error('dxLink FEED_CONFIG is not COMPACT'))
          return
        }
        this.succeed(announcedFields(message))
        return
      case 'CHANNEL_CLOSED':
        this.fail(new Error(`dxLink channel ${message.channel} closed during handshake`))
    }
  }

  private succeed(fields: Map<string, string[]>): void {
    if (this.settled) {
      return
    }
    this.settled = true
    this.stopListening()
    this.resolveDone(fields)
  }

  private fail(error: Error): void {
    if (this.settled) {
      return
    }
    this.settled = true
    this.stopListening()
    this.connection.close(1000)
    this.rejectDone(error)
  }

  private stopListening(): void {
    if (this.timer) {
      clearTimeout(this.timer)
    }
    this.connection.removeEventListener('message', this.onMessage)
    this.connection.removeEventListener('close', this.onClose)
  }

  private send(message: object): void {
    this.connection.send(JSON.stringify(message))
  }
}

export abstract class DxLinkTransport<T extends BaseTransportTypes> extends WebSocketTransport<
  DxLinkTransportTypes<T>
> {
  private fieldsByEventType = new Map<string, string[]>()
  private latestEventTimes = new Map<string, number>()

  protected abstract parseEvent(event: DxLinkEvent): ProviderResult<DxLinkTransportTypes<T>>[]

  constructor(private readonly eventTypes: DxLinkEventType[]) {
    super({
      url: (context) => context.adapterSettings.WS_API_ENDPOINT || '',
      options: ({ adapterSettings: { API_USERNAME, API_PASSWORD } }) => ({
        headers: {
          Authorization: `Basic ${Buffer.from(`${API_USERNAME}:${API_PASSWORD}`).toString(
            'base64',
          )}`,
        },
      }),
      handlers: {
        open: (connection, context) =>
          this.handshake(connection, context.adapterSettings.WS_CONNECTION_OPEN_TIMEOUT),
        message: (message) => this.handleMessage(message),
        heartbeat: (connection) => {
          connection.send(JSON.stringify({ type: 'KEEPALIVE', channel: CONTROL_CHANNEL }))
        },
      },
      builders: {
        customSubscriptionMessages: (_context, subscriptions) =>
          this.subscriptionMessages(subscriptions),
      },
    })
  }

  /** The provider time of an event, or null when the reply has none. */
  protected eventTimeOf(event: DxLinkEvent): number | null {
    return parseNumber(event.time)
  }

  private async handshake(connection: WebSocket, timeoutMs: number): Promise<void> {
    // The field layouts belong to one connection; a reconnect re-learns them.
    this.fieldsByEventType.clear()
    const gate = new HandshakeGate(connection, this.eventTypes, timeoutMs)
    this.mergeAnnouncedFields(await gate.done)
  }

  private mergeAnnouncedFields(fields: Map<string, string[]>): void {
    fields.forEach((list, eventType) => this.fieldsByEventType.set(eventType, list))
  }

  private handleMessage(message: DxLinkMessage): ProviderResult<DxLinkTransportTypes<T>>[] {
    switch (message.type) {
      case 'FEED_DATA':
        return this.decodeFeedData(message.data)
          .filter((event) => this.eventTypes.includes(event.eventType))
          .filter((event) => !this.isStale(event))
          .flatMap((event) => this.parseEvent(event))
      case 'FEED_CONFIG':
        return this.applyFeedConfig(message)
      case 'CHANNEL_CLOSED':
        return this.reconnect(`dxLink closed channel ${message.channel}`)
      case 'AUTH_STATE':
        if (message.state === 'UNAUTHORIZED') {
          logger.warn('dxLink reported an unauthorized feed session')
        }
        return []
      case 'ERROR':
        return this.handleProviderError(message)
      default:
        return []
    }
  }

  private applyFeedConfig(message: DxLinkMessage): ProviderResult<DxLinkTransportTypes<T>>[] {
    if (message.dataFormat !== COMPACT) {
      logger.warn('dxLink FEED_CONFIG changed to an unsupported format; reconnecting')
      this.wsConnection?.close(1000)
      return []
    }
    this.mergeAnnouncedFields(announcedFields(message))
    return []
  }

  private handleProviderError(message: DxLinkMessage): ProviderResult<DxLinkTransportTypes<T>>[] {
    logger.warn(`dxLink error: ${message.error} ${message.message}`)
    // The provider reports its own errors in ERROR frames; count each one.
    metrics
      .get('wsConnectionErrors')
      .labels({ message: message.error ?? 'unknown' })
      .inc()
    if (message.error === TIMEOUT_ERROR) {
      return this.reconnect('dxLink TIMEOUT')
    }
    return []
  }

  private reconnect(reason: string): ProviderResult<DxLinkTransportTypes<T>>[] {
    logger.info(`${reason}; reconnecting`)
    this.wsConnection?.close(1000)
    return []
  }

  private isStale(event: DxLinkEvent): boolean {
    const time = this.eventTimeOf(event)
    if (time === null || !Number.isFinite(time)) {
      return false
    }
    const latest = this.latestEventTimes.get(event.eventSymbol)
    if (latest !== undefined && time < latest) {
      return true
    }
    this.latestEventTimes.set(event.eventSymbol, time)
    return false
  }

  private subscriptionMessages({
    new: added,
    stale,
    desired,
  }: SubscriptionDeltas<TypeFromDefinition<T['Parameters']>>) {
    const desiredSymbols = toSymbols(desired)
    this.pruneLatestEventTimes(desiredSymbols)
    const add = this.toSubscriptions([...toSymbols(added)])
    const remove = this.toSubscriptions(
      [...toSymbols(stale)].filter((symbol) => !desiredSymbols.has(symbol)),
    )
    if (!add.length && !remove.length) {
      return []
    }
    return [
      {
        type: 'FEED_SUBSCRIPTION',
        channel: FEED_CHANNEL,
        ...(add.length ? { add } : {}),
        ...(remove.length ? { remove } : {}),
      },
    ]
  }

  /** Keep the newest-time guard bounded by the symbols that are subscribed now. */
  private pruneLatestEventTimes(symbols: Set<string>): void {
    this.latestEventTimes.forEach((_time, symbol) => {
      if (!symbols.has(symbol)) {
        this.latestEventTimes.delete(symbol)
      }
    })
  }

  protected eventTypesForSymbol(symbol: string): DxLinkEventType[] {
    void symbol
    return this.eventTypes
  }

  private toSubscriptions(symbols: string[]) {
    return symbols.flatMap((symbol) =>
      this.eventTypesForSymbol(symbol).map((type) => ({ type, symbol })),
    )
  }

  private decodeFeedData(data: unknown = []): DxLinkEvent[] {
    if (!Array.isArray(data)) {
      logger.warn('Dropping FEED_DATA: data is not an array')
      return []
    }
    return splitArrayIntoChunks(data, 2).flatMap(([eventType, values]) =>
      this.decodeRecords(eventType, values),
    )
  }

  private decodeRecords(eventType: unknown, values: unknown): DxLinkEvent[] {
    const fields = this.fieldsByEventType.get(eventType as string)
    if (!fields || !Array.isArray(values)) {
      logger.warn(`Dropping ${String(eventType)} data: field layout unknown`)
      return []
    }
    return splitArrayIntoChunks(values, fields.length)
      .filter((record) => record.length === fields.length)
      .map(
        (record) =>
          Object.fromEntries(
            fields.map((field, index) => [field, stripNul(record[index])]),
          ) as DxLinkEvent,
      )
      .filter((record) => this.hasSymbol(record))
  }

  private hasSymbol(record: DxLinkEvent): boolean {
    const valid = typeof record.eventSymbol === 'string' && record.eventSymbol.trim().length > 0
    if (!valid) {
      logger.warn(`Dropping ${String(record.eventType)} record without a symbol`)
    }
    return valid
  }
}

const toSymbols = (params: object[]): Set<string> =>
  new Set(params.map((param) => (param as { base: string }).base))

const stripNul = (value: unknown) =>
  typeof value === 'string' ? value.split('\u0000').join('') : value
