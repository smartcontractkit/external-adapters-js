/** Shared dxLink doubles for the staged handshake and COMPACT frames. */
import { WebSocketClassProvider } from '@chainlink/external-adapter-framework/transports'
import {
  MockWebsocketServer,
  TestAdapter,
} from '@chainlink/external-adapter-framework/util/testing-utils'

type ServerSocket = Parameters<MockWebsocketServer['on']>[1] extends (socket: infer Socket) => void
  ? Socket
  : never

export type DxLinkClientMessage = {
  type: string
  channel?: number
  add?: { symbol: string; type: string }[]
  remove?: { symbol: string; type: string }[]
  acceptEventFields?: Record<string, string[]>
  acceptAggregationPeriod?: number
  acceptDataFormat?: string
  parameters?: Record<string, unknown>
  service?: string
  version?: string
  keepaliveTimeout?: number
  acceptKeepaliveTimeout?: number
}

type FrameLog = { connection: number; at: number; frame: unknown }
export type DirectionalFrameLog = FrameLog & { direction: 'sent' | 'received' }

export const QUOTE_FIELDS = [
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
]

export const TRADE_FIELDS = [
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

export const fieldsForType = (eventType: string): string[] =>
  eventType === 'Quote' ? QUOTE_FIELDS : TRADE_FIELDS

export const setDxLinkTestEnv = (url: string, overrides: Record<string, string> = {}): void => {
  Object.assign(process.env, {
    WS_API_ENDPOINT: url,
    API_USERNAME: 'test-user',
    API_PASSWORD: 'test-pass',
    WS_SUBSCRIPTION_TTL: '60000',
    WS_SUBSCRIPTION_UNRESPONSIVE_TTL: '180000',
    CACHE_MAX_AGE: '60000',
    CACHE_POLLING_MAX_RETRIES: '20',
    CACHE_POLLING_SLEEP_MS: '500',
    WS_CONNECTION_OPEN_TIMEOUT: '2000',
    ...overrides,
  })
}

export const feedConfigFrame = (eventFields?: Record<string, string[]>): object => ({
  type: 'FEED_CONFIG',
  channel: 1,
  aggregationPeriod: 1,
  dataFormat: 'COMPACT',
  ...(eventFields ? { eventFields } : {}),
})

export const feedDataFrame = (eventType: string, values: unknown[]): object => ({
  type: 'FEED_DATA',
  channel: 1,
  data: [eventType, values],
})

/**
 * One COMPACT Quote record in the announced field order. The time fields are
 * separate: the recorded provider layout has eventTime, bidTime and askTime.
 */
export const quoteRow = (
  eventSymbol: string,
  eventTime: unknown,
  bidTime: unknown,
  askTime: unknown,
  bidPrice: unknown,
  askPrice: unknown,
  bidSize: unknown,
  askSize: unknown,
  bidExchangeCode = 'V',
  askExchangeCode = 'V',
): unknown[] => [
  'Quote',
  eventSymbol,
  eventTime,
  bidTime,
  askTime,
  bidPrice,
  askPrice,
  bidSize,
  askSize,
  bidExchangeCode,
  askExchangeCode,
]

export const tradeRow = (
  eventType: 'Trade' | 'TradeETH',
  eventSymbol: string,
  time: unknown,
  price: unknown,
  change: unknown = 0.12,
): unknown[] => [
  eventType,
  eventSymbol,
  time,
  price,
  10,
  12345,
  'V',
  change,
  5000000,
  999000000,
  'UP',
  false,
]

/**
 * Scripted dxLink server. It follows the recorded exchange: SETUP, then
 * AUTH_STATE AUTHORIZED, CHANNEL_OPENED, FEED_SETUP, one FEED_CONFIG without
 * eventFields, then a per-type FEED_CONFIG and FEED_DATA after the
 * corresponding subscription.
 */
export class ScriptedDxLinkServer {
  readonly server: MockWebsocketServer
  readonly clientFrames: FrameLog[] = []
  readonly serverFrames: FrameLog[] = []
  readonly frames: DirectionalFrameLog[] = []
  readonly connectionOpenedAt: number[] = []
  readonly invalidSubscriptionMessages: DxLinkClientMessage[] = []
  readonly sockets: ServerSocket[] = []
  private readonly feedData = new Map<string, object[]>()
  private readonly configuredTypes = new Map<number, Set<string>>()
  private readonly firstConfigSent = new Set<number>()

  constructor(readonly url: string, private readonly sendEventFieldsOnFirstConfig = false) {
    this.server = new MockWebsocketServer(url, { mock: false })
    this.server.on('connection', (socket: ServerSocket) => {
      const connection = this.sockets.length
      this.sockets.push(socket)
      this.connectionOpenedAt.push(Date.now())
      this.configuredTypes.set(connection, new Set())
      socket.on('message', (raw: unknown) => {
        try {
          const message = JSON.parse(String(raw)) as DxLinkClientMessage
          const logged = { connection, at: Date.now(), frame: message }
          this.clientFrames.push(logged)
          this.frames.push({ ...logged, direction: 'received' })
          this.handleClientMessage(connection, socket, message)
        } catch {
          // ignore malformed client frames
        }
      })
    })
  }

  private handleClientMessage(
    connection: number,
    socket: ServerSocket,
    message: DxLinkClientMessage,
  ): void {
    switch (message.type) {
      case 'SETUP':
        this.send(connection, socket, {
          type: 'SETUP',
          channel: 0,
          keepaliveTimeout: 60,
          acceptKeepaliveTimeout: 60,
        })
        this.send(connection, socket, {
          type: 'AUTH_STATE',
          channel: 0,
          state: 'AUTHORIZED',
        })
        return
      case 'CHANNEL_REQUEST':
        this.send(connection, socket, { type: 'CHANNEL_OPENED', channel: 1, service: 'FEED' })
        return
      case 'FEED_SETUP':
        this.sendFirstConfig(connection, socket, message)
        return
      case 'FEED_SUBSCRIPTION':
        this.handleSubscription(connection, socket, message)
    }
  }

  private sendFirstConfig(
    connection: number,
    socket: ServerSocket,
    message: DxLinkClientMessage,
  ): void {
    if (this.firstConfigSent.has(connection)) {
      return
    }
    this.firstConfigSent.add(connection)
    const eventFields = this.sendEventFieldsOnFirstConfig
      ? Object.fromEntries(
          Object.keys(message.acceptEventFields ?? {}).map((type) => [type, fieldsForType(type)]),
        )
      : undefined
    this.send(
      connection,
      socket,
      eventFields && Object.keys(eventFields).length
        ? feedConfigFrame(eventFields)
        : feedConfigFrame(),
    )
  }

  private handleSubscription(
    connection: number,
    socket: ServerSocket,
    message: DxLinkClientMessage,
  ): void {
    const add = message.add ?? []
    const remove = message.remove ?? []
    if (('add' in message && add.length === 0) || ('remove' in message && remove.length === 0)) {
      this.invalidSubscriptionMessages.push(message)
    }
    add.forEach((entry) => {
      const configured = this.configuredTypes.get(connection) ?? new Set<string>()
      if (!configured.has(entry.type)) {
        configured.add(entry.type)
        this.configuredTypes.set(connection, configured)
        this.send(connection, socket, feedConfigFrame({ [entry.type]: fieldsForType(entry.type) }))
      }
      const frames = this.feedData.get(`${entry.type}:${entry.symbol}`) ?? []
      frames.forEach((frame) => this.send(connection, socket, frame))
    })
  }

  private send(connection: number, socket: ServerSocket, frame: object): void {
    const logged = { connection, at: Date.now(), frame }
    this.serverFrames.push(logged)
    this.frames.push({ ...logged, direction: 'sent' })
    try {
      socket.send(JSON.stringify(frame))
    } catch {
      // socket already closed
    }
  }

  setFeedData(eventType: string, symbol: string, frames: object[]): void {
    this.feedData.set(`${eventType}:${symbol}`, frames)
  }

  push(frame: object): void {
    this.sockets.forEach((socket, connection) => this.send(connection, socket, frame))
  }

  pushTo(connection: number, frame: object): void {
    const socket = this.sockets[connection]
    if (socket) {
      this.send(connection, socket, frame)
    }
  }

  closeAll(): void {
    this.sockets.forEach((socket) => socket.close())
  }

  countByType(type: string): number {
    return this.clientFrames.filter((entry) => (entry.frame as DxLinkClientMessage).type === type)
      .length
  }

  messagesFor(connection: number): DxLinkClientMessage[] {
    return this.clientFrames
      .filter((entry) => entry.connection === connection)
      .map((entry) => entry.frame as DxLinkClientMessage)
  }

  serverMessagesFor(connection: number): unknown[] {
    return this.serverFrames
      .filter((entry) => entry.connection === connection)
      .map((entry) => entry.frame)
  }

  connectionForFeedSetup(eventType: string): number | undefined {
    const entry = this.clientFrames.find(
      (frame) =>
        (frame.frame as DxLinkClientMessage).type === 'FEED_SETUP' &&
        Object.keys((frame.frame as DxLinkClientMessage).acceptEventFields ?? {}).includes(
          eventType,
        ),
    )
    return entry?.connection
  }

  latestConnectionForFeedSetup(eventType: string): number | undefined {
    const entries = this.clientFrames.filter(
      (frame) =>
        (frame.frame as DxLinkClientMessage).type === 'FEED_SETUP' &&
        Object.keys((frame.frame as DxLinkClientMessage).acceptEventFields ?? {}).includes(
          eventType,
        ),
    )
    return entries.length ? entries[entries.length - 1].connection : undefined
  }

  feedSetupFor(connection: number): DxLinkClientMessage | undefined {
    return this.messagesFor(connection).find((message) => message.type === 'FEED_SETUP')
  }

  added(): { symbol: string; type: string }[] {
    return this.clientFrames
      .filter((entry) => (entry.frame as DxLinkClientMessage).type === 'FEED_SUBSCRIPTION')
      .flatMap((entry) => (entry.frame as DxLinkClientMessage).add ?? [])
  }

  removed(): { symbol: string; type: string }[] {
    return this.clientFrames
      .filter((entry) => (entry.frame as DxLinkClientMessage).type === 'FEED_SUBSCRIPTION')
      .flatMap((entry) => (entry.frame as DxLinkClientMessage).remove ?? [])
  }
}

export type RecordedSocketOptions = {
  url: string
  options?: { headers?: Record<string, string> }
}

/**
 * Wraps the mocked WebSocket constructor so the test can assert the provider
 * request that the framework makes. Call after `mockWebSocketProvider`.
 */
export const recordSocketOptions = (): RecordedSocketOptions[] => {
  const recorded: RecordedSocketOptions[] = []
  const MockedSocket = WebSocketClassProvider.get()
  class RecordingSocket extends MockedSocket {
    constructor(
      url: string,
      protocols?: string | string[],
      options?: { headers?: Record<string, string> },
    ) {
      recorded.push({ url, options })
      super(url, protocols)
    }
  }
  WebSocketClassProvider.set(RecordingSocket)
  return recorded
}

type AdapterResponse = { statusCode: number; json: () => unknown }

/**
 * Polls one adapter request while advancing the fake clock. The predicate
 * states the response the test needs; the helper stops at the first match or
 * when the fake deadline passes, so a broken connection fails the assertion
 * instead of hanging.
 */
export async function requestUntil(
  adapter: TestAdapter,
  request: object,
  done: (statusCode: number, body: Record<string, unknown>) => boolean,
  maxFakeMs = 30000,
): Promise<{ statusCode: number; body: Record<string, unknown> }> {
  const clock = adapter.clock
  if (!clock) {
    throw new Error('requestUntil needs a fake clock')
  }
  const deadline = Number(clock.now) + maxFakeMs
  let response = (await adapter.request(request)) as AdapterResponse
  let body = response.json() as Record<string, unknown>
  while (!done(response.statusCode, body) && Number(clock.now) < deadline) {
    await clock.tickAsync(250)
    response = (await adapter.request(request)) as AdapterResponse
    body = response.json() as Record<string, unknown>
  }
  return { statusCode: response.statusCode, body }
}

/** Advances the fake clock until the predicate is true, or the fake deadline passes. */
export async function tickUntil(
  adapter: TestAdapter,
  predicate: () => boolean,
  maxFakeMs = 30000,
): Promise<boolean> {
  const clock = adapter.clock
  if (!clock) {
    throw new Error('tickUntil needs a fake clock')
  }
  const deadline = Number(clock.now) + maxFakeMs
  while (!predicate() && Number(clock.now) < deadline) {
    await clock.tickAsync(250)
  }
  return predicate()
}
