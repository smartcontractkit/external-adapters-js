import { MarketStatus } from '@chainlink/external-adapter-framework/adapter'
import { TZDate } from '@date-fns/tz'
import { getStatusFromStaticSchedule } from '../../src/source/static'
import { expectClosesAt, expectOpensAt } from './utils'

describe('getStatusFromStaticSchedule (STATIC_SSE)', () => {
  const TZ = 'Asia/Shanghai'

  beforeEach(() => {
    jest.useFakeTimers()
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  describe('holidays', () => {
    it('New Year: closes at 14:57 CST Dec 31 2026, closed all day Jan 1 2027, reopens at 9:30 CST Jan 4 2027', () => {
      expectClosesAt('STATIC_SSE', new TZDate(2026, 11, 31, 14, 57, 0, 0, TZ))
      jest.setSystemTime(new TZDate(2027, 0, 1, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_SSE').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_SSE', new TZDate(2027, 0, 4, 9, 30, 0, 0, TZ))
    })

    it('Chinese New Year: closes at 14:57 CST Feb 4, closed Feb 5 and Feb 8-12, reopens at 9:30 CST Feb 15 2027', () => {
      expectClosesAt('STATIC_SSE', new TZDate(2027, 1, 4, 14, 57, 0, 0, TZ))
      for (const day of [5, 8, 9, 10, 11, 12]) {
        jest.setSystemTime(new TZDate(2027, 1, day, 10, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_SSE').marketStatus).toEqual(MarketStatus.CLOSED)
      }
      expectOpensAt('STATIC_SSE', new TZDate(2027, 1, 15, 9, 30, 0, 0, TZ))
    })

    it('Qingming Festival: closes at 14:57 CST Apr 2, closed all day Apr 5, reopens at 9:30 CST Apr 6 2027', () => {
      expectClosesAt('STATIC_SSE', new TZDate(2027, 3, 2, 14, 57, 0, 0, TZ))
      jest.setSystemTime(new TZDate(2027, 3, 5, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_SSE').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_SSE', new TZDate(2027, 3, 6, 9, 30, 0, 0, TZ))
    })

    it('Labour Day: closes at 14:57 CST Apr 30, closed all day May 3-5, reopens at 9:30 CST May 6 2027', () => {
      expectClosesAt('STATIC_SSE', new TZDate(2027, 3, 30, 14, 57, 0, 0, TZ))
      for (const day of [3, 4, 5]) {
        jest.setSystemTime(new TZDate(2027, 4, day, 10, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_SSE').marketStatus).toEqual(MarketStatus.CLOSED)
      }
      expectOpensAt('STATIC_SSE', new TZDate(2027, 4, 6, 9, 30, 0, 0, TZ))
    })

    it('Dragon Boat Festival: closes at 14:57 CST Jun 8, closed all day Jun 9, reopens at 9:30 CST Jun 10 2027', () => {
      expectClosesAt('STATIC_SSE', new TZDate(2027, 5, 8, 14, 57, 0, 0, TZ))
      jest.setSystemTime(new TZDate(2027, 5, 9, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_SSE').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_SSE', new TZDate(2027, 5, 10, 9, 30, 0, 0, TZ))
    })

    it('Mid-Autumn Festival: closes at 14:57 CST Sep 14, closed all day Sep 15, reopens at 9:30 CST Sep 16 2027', () => {
      expectClosesAt('STATIC_SSE', new TZDate(2027, 8, 14, 14, 57, 0, 0, TZ))
      jest.setSystemTime(new TZDate(2027, 8, 15, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_SSE').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_SSE', new TZDate(2027, 8, 16, 9, 30, 0, 0, TZ))
    })

    it('National Day: closes at 14:57 CST Sep 30, closed Oct 1 and Oct 4-7, reopens at 9:30 CST Oct 8 2027', () => {
      expectClosesAt('STATIC_SSE', new TZDate(2027, 8, 30, 14, 57, 0, 0, TZ))
      for (const day of [1, 4, 5, 6, 7]) {
        jest.setSystemTime(new TZDate(2027, 9, day, 10, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_SSE').marketStatus).toEqual(MarketStatus.CLOSED)
      }
      expectOpensAt('STATIC_SSE', new TZDate(2027, 9, 8, 9, 30, 0, 0, TZ))
    })
  })

  describe('weekend (Friday close - Monday 9:30 CST open)', () => {
    it('closes at Friday 14:57 CST (Jan 9, 2026)', () => {
      expectClosesAt('STATIC_SSE', new TZDate(2026, 0, 9, 14, 57, 0, 0, TZ))
    })

    it('reopens at Monday 9:30 CST (Jan 12, 2026)', () => {
      expectOpensAt('STATIC_SSE', new TZDate(2026, 0, 12, 9, 30, 0, 0, TZ))
    })
  })

  describe('lunch break (11:30 - 13:00 CST)', () => {
    it('closes at 11:30 and reopens at 13:00 CST on a weekday (Jan 12, 2026)', () => {
      expectClosesAt('STATIC_SSE', new TZDate(2026, 0, 12, 11, 30, 0, 0, TZ))
      expectOpensAt('STATIC_SSE', new TZDate(2026, 0, 12, 13, 0, 0, 0, TZ))
    })
  })

  describe('end of day (14:57 CST)', () => {
    it('closes at 14:57 CST on a weekday (Jan 12, 2026)', () => {
      expectClosesAt('STATIC_SSE', new TZDate(2026, 0, 12, 14, 57, 0, 0, TZ))
    })
  })

  describe('open', () => {
    it('is open at 10:30 CST on a weekday (Jan 12, 2026)', () => {
      jest.setSystemTime(new TZDate(2026, 0, 12, 10, 30, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_SSE').marketStatus).toEqual(MarketStatus.OPEN)
    })

    it('is open at 14:00 CST on a weekday (Jan 12, 2026)', () => {
      jest.setSystemTime(new TZDate(2026, 0, 12, 14, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_SSE').marketStatus).toEqual(MarketStatus.OPEN)
    })
  })
})
