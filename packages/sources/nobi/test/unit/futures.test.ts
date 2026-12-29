import { LoggerFactoryProvider } from '@chainlink/external-adapter-framework/util'
import { handleFuturesFrames } from '../../src/lib/futures'
import { buildQuoteTransport, invalidSymbols } from '../../src/transport/stock_quotes'

LoggerFactoryProvider.set()

const config = { ROLL_DATE_TIMEZONE: 'America/New_York', ROLL_DATE_TIME_SECONDS: 0 }
const T = 1762819200000 // 2026-11-11T00:00:00Z
const PAIR = 'Commodity:ALL:CL1/USD'

const frame = (overrides: Record<string, unknown> = {}) => ({
  generic_symbol: 'CL1/USD',
  expiry_date: '2027-01-20',
  roll_date: '2027-01-14',
  trading_day_of_month: 9,
  trading_days_in_month: 22,
  ingress_ts: T,
  price: 79.5,
  spread: 0.5,
  price_goldman_roll: 79.25,
  price_goldman_continuous_roll: 79.125,
  message: '',
  ...overrides,
})

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const parse = (message: unknown, settings = config): any =>
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  handleFuturesFrames(message as any, settings)

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const transport = () => (buildQuoteTransport() as any).config

const seconds = (iso: string) => Date.parse(iso) / 1000

describe('handleFuturesFrames', () => {
  it('maps a frame to a single cache entry', () => {
    expect(parse(frame())).toEqual([
      {
        params: { base: PAIR, quote: 'USD', assetType: 'futures', requireVolume: false },
        response: {
          result: null,
          data: {
            mid_price: 79.5,
            bid_price: 79.25,
            bid_volume: null,
            ask_price: 79.75,
            ask_volume: null,
            last_price: null,
            contract_month: 12,
            expiry_date: seconds('2027-01-20T00:00:00-05:00'),
            roll_date: seconds('2027-01-14T00:00:00-05:00'),
            trading_day_of_month: 9,
            price_goldman_roll: 79.25,
            price_goldman_continuous_roll: 79.125,
          },
          timestamps: { providerIndicatedTimeUnixMs: T },
        },
      },
    ])
  })

  it('upper cases the generic symbol', () => {
    expect(parse(frame({ generic_symbol: 'cl1/usd' }))[0].params.base).toBe(PAIR)
  })

  it('accepts numeric strings', () => {
    const [{ response }] = parse(frame({ price: '79.5', spread: '0.5', trading_day_of_month: '9' }))
    expect(response.data).toMatchObject({
      mid_price: 79.5,
      bid_price: 79.25,
      ask_price: 79.75,
      trading_day_of_month: 9,
    })
  })

  it('accepts a zero spread', () => {
    const [{ response }] = parse(frame({ spread: 0 }))
    expect(response.data).toMatchObject({ bid_price: 79.5, ask_price: 79.5 })
  })

  it.each([0, 1, 22])('accepts trading_day_of_month %d', (day) => {
    expect(parse(frame({ trading_day_of_month: day }))).toHaveLength(1)
  })

  describe('dates', () => {
    it('offsets only roll_date by ROLL_DATE_TIME_SECONDS', () => {
      const [{ response }] = parse(frame(), { ...config, ROLL_DATE_TIME_SECONDS: 3600 })
      expect(response.data.roll_date).toBe(seconds('2027-01-14T01:00:00-05:00'))
      expect(response.data.expiry_date).toBe(seconds('2027-01-20T00:00:00-05:00'))
    })

    it('uses ROLL_DATE_TIMEZONE', () => {
      const [{ response }] = parse(frame(), { ...config, ROLL_DATE_TIMEZONE: 'Asia/Tokyo' })
      expect(response.data.expiry_date).toBe(seconds('2027-01-20T00:00:00+09:00'))
    })

    it('follows daylight saving time', () => {
      const [{ response }] = parse(frame({ expiry_date: '2027-07-20' }))
      expect(response.data.expiry_date).toBe(seconds('2027-07-20T00:00:00-04:00'))
    })
  })

  it('omits timestamps when ingress_ts is missing', () => {
    const [{ response }] = parse(frame({ ingress_ts: undefined }))
    expect(response).not.toHaveProperty('timestamps')
  })

  describe.each([
    'price',
    'spread',
    'trading_day_of_month',
    'trading_days_in_month',
    'price_goldman_roll',
    'price_goldman_continuous_roll',
  ])('invalid %s', (field) => {
    it.each([undefined, null, '', 'abc', -1, NaN, Infinity])('drops the frame for %p', (value) => {
      expect(parse(frame({ [field]: value }))).toEqual([])
    })
  })

  it.each([23])('drops trading_day_of_month %d', (day) => {
    expect(parse(frame({ trading_day_of_month: day }))).toEqual([])
  })

  describe.each(['expiry_date', 'roll_date'])('invalid %s', (field) => {
    it.each([undefined, null, '', 'abc', '2027-13-01', '2027-02-30'])(
      'drops the frame for %p',
      (value) => {
        expect(parse(frame({ [field]: value }))).toEqual([])
      },
    )
  })

  it.each([undefined, ''])('drops the frame for generic_symbol %p', (generic_symbol) => {
    expect(parse(frame({ generic_symbol }))).toEqual([])
  })

  it.each(['abc', 0, 1762819200])('drops the frame for ingress_ts %p', (ingress_ts) => {
    expect(parse(frame({ ingress_ts }))).toEqual([])
  })
})

describe('futures in the stock_quotes transport', () => {
  beforeEach(() => invalidSymbols.clear())

  const stock = { base: 'Equity:US:AAPL/USD', quote: 'USD' }
  const futures = { base: PAIR, quote: 'USD', assetType: 'futures' }
  const messagesFor = (subscriptions: unknown) =>
    transport().builders.customSubscriptionMessages(undefined, subscriptions)

  it('subscribes futures and market data separately', () => {
    const all = [stock, futures]
    expect(messagesFor({ desired: all, new: all, stale: [] })).toEqual([
      { method: 'subscribe_market_data', params: { pairs: [stock.base] } },
      { method: 'subscribe_futures', params: { pairs: [PAIR] } },
    ])
  })

  it('does not resubscribe market data when only a futures pair is new', () => {
    expect(messagesFor({ desired: [stock, futures], new: [futures], stale: [] })).toEqual([
      { method: 'subscribe_futures', params: { pairs: [PAIR] } },
    ])
  })

  it('unsubscribes a stale futures pair', () => {
    expect(messagesFor({ desired: [stock], new: [], stale: [futures] })).toEqual([
      { method: 'unsubscribe_futures', params: { pairs: [PAIR] } },
    ])
  })

  it('marks a futures pair not found response as futures and blocks it', () => {
    const result = transport().handlers.message({ message: `pair not found: ${PAIR}` })

    expect(result).toHaveLength(2)
    for (const entry of result) {
      expect(entry.params).toMatchObject({ base: PAIR, assetType: 'futures' })
      expect(entry.response.statusCode).toBe(502)
    }
    expect(messagesFor({ desired: [futures], new: [futures], stale: [] })).toEqual([])
  })

  it('unblocks a pair once a valid futures frame arrives', () => {
    invalidSymbols.add(PAIR)
    transport().handlers.message(frame(), { adapterSettings: config })
    expect(invalidSymbols.has(PAIR)).toBe(false)
  })
})
