/** Shared dxLink test doubles for the staged handshake and COMPACT frames. */
import {
  MockWebsocketServer,
  TestAdapter,
} from '@chainlink/external-adapter-framework/util/testing-utils'

type ServerSocket = Parameters<MockWebsocketServer['on']>[1] extends (socket: infer Socket) => void
  ? Socket
  : never

type Subscription = { type: string; symbol: string }

export type DxLinkFrame = {
  type: string
  channel?: number
  add?: Subscription[]
  remove?: Subscription[]
  acceptEventFields?: Record<string, string[]>
  acceptAggregationPeriod?: number
  acceptDataFormat?: string
  dataFormat?: string
  data?: unknown[]
  eventFields?: Record<string, string[]>
  parameters?: Record<string, unknown>
  service?: string
  version?: string
  keepaliveTimeout?: number
  acceptKeepaliveTimeout?: number
  error?: string
  message?: string
  state?: string
  clientId?: string
}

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

const fieldsForType = (eventType: string): string[] =>
  eventType === 'Quote' ? QUOTE_FIELDS : TRADE_FIELDS

// Deterministic cache polling for the adapter-under-test (framework env).
process.env.CACHE_POLLING_MAX_RETRIES = '20'
process.env.CACHE_POLLING_SLEEP_MS = '500'

export const setDxLinkTestEnv = (url: string, overrides: Record<string, string> = {}): void => {
  Object.assign(process.env, {
    WS_API_ENDPOINT: url,
    API_USERNAME: 'fake-user',
    API_PASSWORD: 'fake-pass',
    WS_SUBSCRIPTION_TTL: '60000',
    WS_SUBSCRIPTION_UNRESPONSIVE_TTL: '180000',
    CACHE_MAX_AGE: '60000',
    WS_CONNECTION_OPEN_TIMEOUT: '2000',
    WS_HEARTBEAT_INTERVAL_MS: '5000',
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

export const feedDataFrame = (eventType: string, ...records: unknown[][]): object => ({
  type: 'FEED_DATA',
  channel: 1,
  data: [eventType, records.flat()],
})

/**
 * One COMPACT Quote record in the announced field order. The provider publishes
 * a separate time per side; the quote's time is the newer side.
 */
export const quoteRow = (
  eventSymbol: string,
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
  0,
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
): unknown[] => [
  eventType,
  eventSymbol,
  time,
  price,
  10,
  12345,
  'V',
  0.12,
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
  readonly frames: { direction: 'sent' | 'received'; connection: number; frame: DxLinkFrame }[] = []
  readonly invalidSubscriptionMessages: DxLinkFrame[] = []
  readonly sockets: ServerSocket[] = []
  private readonly feedData = new Map<string, object[]>()
  private readonly configuredTypes = new Map<number, Set<string>>()
  private readonly firstConfigSent = new Set<number>()
  constructor(url: string) {
    this.server = new MockWebsocketServer(url, { mock: false })
    this.server.on('connection', (socket: ServerSocket) => {
      const connection = this.sockets.length
      this.sockets.push(socket)
      this.configuredTypes.set(connection, new Set())
      socket.on('message', (raw: unknown) => {
        try {
          const frame = JSON.parse(String(raw)) as DxLinkFrame
          this.frames.push({ direction: 'received', connection, frame })
          this.handleClientMessage(connection, socket, frame)
        } catch {
          // ignore malformed client frames
        }
      })
    })
  }

  get clientMessages(): DxLinkFrame[] {
    return this.frames.filter((entry) => entry.direction === 'received').map((entry) => entry.frame)
  }

  messagesFor(connection: number): DxLinkFrame[] {
    return this.frames
      .filter((entry) => entry.direction === 'received' && entry.connection === connection)
      .map((entry) => entry.frame)
  }

  framesFor(connection: number): { direction: 'sent' | 'received'; frame: DxLinkFrame }[] {
    return this.frames
      .filter((entry) => entry.connection === connection)
      .map(({ direction, frame }) => ({ direction, frame }))
  }

  private handleClientMessage(connection: number, socket: ServerSocket, frame: DxLinkFrame): void {
    switch (frame.type) {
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
        this.handleFeedSetup(connection, socket)
        return
      case 'FEED_SUBSCRIPTION':
        this.handleSubscription(connection, socket, frame)
    }
  }

  private handleFeedSetup(connection: number, socket: ServerSocket): void {
    if (this.firstConfigSent.has(connection)) {
      return
    }
    this.firstConfigSent.add(connection)
    this.send(connection, socket, feedConfigFrame())
  }

  private handleSubscription(connection: number, socket: ServerSocket, frame: DxLinkFrame): void {
    const add = frame.add ?? []
    const remove = frame.remove ?? []
    if (('add' in frame && add.length === 0) || ('remove' in frame && remove.length === 0)) {
      this.invalidSubscriptionMessages.push(frame)
    }
    add.forEach((entry) => {
      const configured = this.configuredTypes.get(connection) ?? new Set<string>()
      if (!configured.has(entry.type)) {
        configured.add(entry.type)
        this.configuredTypes.set(connection, configured)
        this.send(connection, socket, feedConfigFrame({ [entry.type]: fieldsForType(entry.type) }))
      }
      const frames = this.feedData.get(`${entry.type}:${entry.symbol}`) ?? []
      frames.forEach((stored) => this.send(connection, socket, stored))
    })
  }

  private send(connection: number, socket: ServerSocket, frame: object): void {
    this.frames.push({ direction: 'sent', connection, frame: frame as DxLinkFrame })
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
    return this.clientMessages.filter((frame) => frame.type === type).length
  }

  connectionForFeedSetup(eventType: string): number | undefined {
    return this.frames.find(
      (entry) =>
        entry.direction === 'received' &&
        entry.frame.type === 'FEED_SETUP' &&
        Object.keys(entry.frame.acceptEventFields ?? {}).includes(eventType),
    )?.connection
  }

  added(): Subscription[] {
    return this.clientMessages
      .filter((frame) => frame.type === 'FEED_SUBSCRIPTION')
      .flatMap((frame) => frame.add ?? [])
  }

  removed(): Subscription[] {
    return this.clientMessages
      .filter((frame) => frame.type === 'FEED_SUBSCRIPTION')
      .flatMap((frame) => frame.remove ?? [])
  }
}

type TestAdapterLike = Pick<TestAdapter, 'request' | 'clock'>

export async function flushFrames(testAdapter: TestAdapterLike, fakeMs = 500): Promise<void> {
  await testAdapter.clock?.tickAsync?.(fakeMs)
}

export async function awaitWs(
  testAdapter: TestAdapterLike,
  predicate: () => boolean,
  maxFakeMs = 10000,
): Promise<boolean> {
  const clock = testAdapter.clock
  if (!clock) {
    return predicate()
  }
  const deadline = Number(clock.now) + maxFakeMs
  while (!predicate() && Number(clock.now) < deadline) {
    await clock.tickAsync(Math.min(500, deadline - Number(clock.now)))
  }
  return predicate()
}
