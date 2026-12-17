jest.mock('@chainlink/external-adapter-framework/validation/market-status', () => {
  return {
    isWeekendNow: jest.fn(),
  }
})

jest.mock('@chainlink/external-adapter-framework/util', () => ({
  ...jest.requireActual('@chainlink/external-adapter-framework/util'),
  makeLogger: jest.fn(() => ({ warn: jest.fn() })),
}))

import {
  MarketStatus,
  TwentyfourFiveMarketStatus,
} from '@chainlink/external-adapter-framework/adapter'
import { isWeekendNow } from '@chainlink/external-adapter-framework/validation/market-status'

import { parseMarketStatus, transport } from '../../src/transport/market-status'

describe('parseMarketStatus', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('type: regular', () => {
    const param = {
      market: 'NYSE',
      type: 'regular' as const,
      force245MarketStatus: false,
    }

    it('return OPEN when status is Open', () => {
      expect(parseMarketStatus(param, 'Open')).toStrictEqual({
        status: MarketStatus.OPEN,
        string: 'OPEN',
      })
    })

    it('return CLOSED when status is Closed', () => {
      expect(parseMarketStatus(param, 'Closed')).toStrictEqual({
        status: MarketStatus.CLOSED,
        string: 'CLOSED',
      })
    })

    it('return UNKNOWN when status is empty or random string', () => {
      expect(parseMarketStatus(param, '')).toStrictEqual({
        status: MarketStatus.UNKNOWN,
        string: 'UNKNOWN',
      })

      expect(parseMarketStatus(param, 'random')).toStrictEqual({
        status: MarketStatus.UNKNOWN,
        string: 'UNKNOWN',
      })
    })
  })

  describe('type: 24/5', () => {
    const baseParam = {
      market: 'BTC',
      type: '24/5' as const,
      weekend: '520-020:America/New_York',
      force245MarketStatus: false,
    }

    it('return WEEKEND when isWeekend returns true', () => {
      ;(isWeekendNow as jest.Mock).mockReturnValue(true)
      expect(parseMarketStatus(baseParam, '', '')).toStrictEqual({
        status: TwentyfourFiveMarketStatus.WEEKEND,
        string: 'WEEKEND',
      })
    })

    it('return REGULAR - open', () => {
      ;(isWeekendNow as jest.Mock).mockReturnValue(false)
      expect(parseMarketStatus(baseParam, 'Open', 'Primary Trading Session/A')).toStrictEqual({
        status: TwentyfourFiveMarketStatus.REGULAR,
        string: 'REGULAR',
      })
    })

    it('return REGULAR - closed', () => {
      ;(isWeekendNow as jest.Mock).mockReturnValue(false)
      expect(
        parseMarketStatus(baseParam, 'Closed', 'Columbus Day - Primary Trading Session'),
      ).toStrictEqual({
        status: TwentyfourFiveMarketStatus.REGULAR,
        string: 'REGULAR',
      })
    })

    it('return UNKNOWN - open', () => {
      ;(isWeekendNow as jest.Mock).mockReturnValue(false)
      expect(parseMarketStatus(baseParam, 'Open', 'random')).toStrictEqual({
        status: TwentyfourFiveMarketStatus.UNKNOWN,
        string: 'UNKNOWN',
      })
    })

    it('return PRE_MARKET', () => {
      ;(isWeekendNow as jest.Mock).mockReturnValue(false)
      expect(
        parseMarketStatus(baseParam, 'Closed', 'Columbus Day - Pre-Trading Session'),
      ).toStrictEqual({
        status: TwentyfourFiveMarketStatus.PRE_MARKET,
        string: 'PRE_MARKET',
      })
    })

    it('return POST_MARKET', () => {
      ;(isWeekendNow as jest.Mock).mockReturnValue(false)
      expect(
        parseMarketStatus(baseParam, 'Closed', 'Columbus Day - Post-Trading Session'),
      ).toStrictEqual({
        status: TwentyfourFiveMarketStatus.POST_MARKET,
        string: 'POST_MARKET',
      })
    })

    it('return OVERNIGHT', () => {
      ;(isWeekendNow as jest.Mock).mockReturnValue(false)
      expect(parseMarketStatus(baseParam, 'Closed', 'overnight')).toStrictEqual({
        status: TwentyfourFiveMarketStatus.OVERNIGHT,
        string: 'OVERNIGHT',
      })
    })

    it('return WEEKEND - reason does not match existing patterns', () => {
      ;(isWeekendNow as jest.Mock).mockReturnValue(false)
      expect(parseMarketStatus(baseParam, 'Closed', 'Veterans Day')).toStrictEqual({
        status: TwentyfourFiveMarketStatus.WEEKEND,
        string: 'WEEKEND',
      })
    })
  })
})

describe('market-status parseResponse', () => {
  it('returns a 502 response when the requested fin_id is missing', () => {
    const param = {
      market: 'forex',
      type: 'regular' as const,
      weekend: '520-020:America/New_York',
      force245MarketStatus: false,
    }
    const results = (transport as any).config.parseResponse([param], {
      data: { data: {} },
    })
    expect(results).toHaveLength(1)
    expect(results[0].params).toEqual(param)
    expect(results[0].response.statusCode).toBe(502)
    expect(results[0].response.errorMessage).toContain('US.CHNLNK.FX')
  })
})
