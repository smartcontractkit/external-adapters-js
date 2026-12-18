import { MarketStatus } from '@chainlink/external-adapter-framework/adapter'
import { TZDate } from '@date-fns/tz'
import { getStatusFromStaticSchedule } from '../../src/source/static'
import { expectClosesAt, expectOpensAt } from './utils'

describe('getStatusFromStaticSchedule (STATIC_KRX)', () => {
  const TZ = 'Asia/Seoul'

  beforeEach(() => {
    jest.useFakeTimers()
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  describe('holidays (HOLIDAY_SCHEDULE in static-krx.ts)', () => {
    it('Dec 25: closes at 15:20 KST Dec 24, closed Dec 25 10:00, reopens at 9AM KST Dec 28 2026', () => {
      expectClosesAt('STATIC_KRX', new TZDate(2026, 11, 24, 15, 20, 0, 0, TZ))
      jest.setSystemTime(new TZDate(2026, 11, 25, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_KRX').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_KRX', new TZDate(2026, 11, 28, 9, 0, 0, 0, TZ))
    })

    it('Dec 31 + Jan 1: closes at 15:20 KST Dec 30, closed Dec 31 and Jan 1 10:00, reopens at 10AM KST Jan 4 2027 (delayed open)', () => {
      expectClosesAt('STATIC_KRX', new TZDate(2026, 11, 30, 15, 20, 0, 0, TZ))
      jest.setSystemTime(new TZDate(2026, 11, 31, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_KRX').marketStatus).toEqual(MarketStatus.CLOSED)
      jest.setSystemTime(new TZDate(2027, 0, 1, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_KRX').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_KRX', new TZDate(2027, 0, 4, 10, 0, 0, 0, TZ))
    })

    it('Jan 4: first trading day of the year, delayed open (09:00–10:00 closed)', () => {
      jest.setSystemTime(new TZDate(2027, 0, 4, 9, 30, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_KRX').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_KRX', new TZDate(2027, 0, 4, 10, 0, 0, 0, TZ))
    })

    it('Feb 8–9: closes at 15:20 KST Feb 5, closed Feb 8–9 10:00, reopens at 9AM KST Feb 10 2027', () => {
      expectClosesAt('STATIC_KRX', new TZDate(2027, 1, 5, 15, 20, 0, 0, TZ))
      jest.setSystemTime(new TZDate(2027, 1, 8, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_KRX').marketStatus).toEqual(MarketStatus.CLOSED)
      jest.setSystemTime(new TZDate(2027, 1, 9, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_KRX').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_KRX', new TZDate(2027, 1, 10, 9, 0, 0, 0, TZ))
    })

    it('Mar 1: closes at 15:20 KST Feb 26, closed Mar 1 10:00, reopens at 9AM KST Mar 2 2027', () => {
      expectClosesAt('STATIC_KRX', new TZDate(2027, 1, 26, 15, 20, 0, 0, TZ))
      jest.setSystemTime(new TZDate(2027, 2, 1, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_KRX').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_KRX', new TZDate(2027, 2, 2, 9, 0, 0, 0, TZ))
    })

    it('May 3: closes at 15:20 KST Apr 30, closed May 3 10:00, reopens at 9AM KST May 4 2027', () => {
      expectClosesAt('STATIC_KRX', new TZDate(2027, 3, 30, 15, 20, 0, 0, TZ))
      jest.setSystemTime(new TZDate(2027, 4, 3, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_KRX').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_KRX', new TZDate(2027, 4, 4, 9, 0, 0, 0, TZ))
    })

    it('May 5: closes at 15:20 KST May 4, closed May 5 10:00, reopens at 9AM KST May 6 2027', () => {
      expectClosesAt('STATIC_KRX', new TZDate(2027, 4, 4, 15, 20, 0, 0, TZ))
      jest.setSystemTime(new TZDate(2027, 4, 5, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_KRX').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_KRX', new TZDate(2027, 4, 6, 9, 0, 0, 0, TZ))
    })

    it("May 13: closes at 15:20 KST May 12, closed May 13 10:00, reopens at 9AM KST May 14 2027 (Buddha's Birthday)", () => {
      expectClosesAt('STATIC_KRX', new TZDate(2027, 4, 12, 15, 20, 0, 0, TZ))
      jest.setSystemTime(new TZDate(2027, 4, 13, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_KRX').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_KRX', new TZDate(2027, 4, 14, 9, 0, 0, 0, TZ))
    })

    it('Jul 19: closes at 15:20 KST Jul 16, closed Jul 19 10:00, reopens at 9AM KST Jul 20 2027', () => {
      expectClosesAt('STATIC_KRX', new TZDate(2027, 6, 16, 15, 20, 0, 0, TZ))
      jest.setSystemTime(new TZDate(2027, 6, 19, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_KRX').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_KRX', new TZDate(2027, 6, 20, 9, 0, 0, 0, TZ))
    })

    it('Aug 16: closes at 15:20 KST Aug 13, closed Aug 16 10:00, reopens at 9AM KST Aug 17 2027', () => {
      expectClosesAt('STATIC_KRX', new TZDate(2027, 7, 13, 15, 20, 0, 0, TZ))
      jest.setSystemTime(new TZDate(2027, 7, 16, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_KRX').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_KRX', new TZDate(2027, 7, 17, 9, 0, 0, 0, TZ))
    })

    it('Sep 14–16: closes at 15:20 KST Sep 13, closed Sep 14–16 10:00, reopens at 9AM KST Sep 17 2027', () => {
      expectClosesAt('STATIC_KRX', new TZDate(2027, 8, 13, 15, 20, 0, 0, TZ))
      jest.setSystemTime(new TZDate(2027, 8, 14, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_KRX').marketStatus).toEqual(MarketStatus.CLOSED)
      jest.setSystemTime(new TZDate(2027, 8, 15, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_KRX').marketStatus).toEqual(MarketStatus.CLOSED)
      jest.setSystemTime(new TZDate(2027, 8, 16, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_KRX').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_KRX', new TZDate(2027, 8, 17, 9, 0, 0, 0, TZ))
    })

    it('Oct 4: closes at 15:20 KST Oct 1, closed Oct 4 10:00, reopens at 9AM KST Oct 5 2027', () => {
      expectClosesAt('STATIC_KRX', new TZDate(2027, 9, 1, 15, 20, 0, 0, TZ))
      jest.setSystemTime(new TZDate(2027, 9, 4, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_KRX').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_KRX', new TZDate(2027, 9, 5, 9, 0, 0, 0, TZ))
    })

    it('Oct 11: closes at 15:20 KST Oct 8, closed Oct 11 10:00, reopens at 9AM KST Oct 12 2027', () => {
      expectClosesAt('STATIC_KRX', new TZDate(2027, 9, 8, 15, 20, 0, 0, TZ))
      jest.setSystemTime(new TZDate(2027, 9, 11, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_KRX').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_KRX', new TZDate(2027, 9, 12, 9, 0, 0, 0, TZ))
    })

    describe('Nov 18: (9:00–10:00 closed, 15:20–16:20 open)', () => {
      it('is closed at 9:30 KST on Nov 18, 2027', () => {
        jest.setSystemTime(new TZDate(2027, 10, 18, 9, 30, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_KRX').marketStatus).toEqual(MarketStatus.CLOSED)
      })

      it('is open at 10:00 KST on Nov 18, 2027', () => {
        expectOpensAt('STATIC_KRX', new TZDate(2027, 10, 18, 10, 0, 0, 0, TZ))
      })

      it('is open at 15:30 KST on Nov 18, 2027', () => {
        jest.setSystemTime(new TZDate(2027, 10, 18, 15, 30, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_KRX').marketStatus).toEqual(MarketStatus.OPEN)
      })

      it('is closed at 16:20 KST on Nov 18, 2027', () => {
        expectClosesAt('STATIC_KRX', new TZDate(2027, 10, 18, 16, 20, 0, 0, TZ))
      })
    })

    it('Dec 27: closes at 15:20 KST Dec 24, closed Dec 27 10:00, reopens at 9AM KST Dec 28 2027', () => {
      expectClosesAt('STATIC_KRX', new TZDate(2027, 11, 24, 15, 20, 0, 0, TZ))
      jest.setSystemTime(new TZDate(2027, 11, 27, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_KRX').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_KRX', new TZDate(2027, 11, 28, 9, 0, 0, 0, TZ))
    })

    it('Dec 31: closes at 15:20 KST Dec 30, closed Dec 31 10:00, reopens at 9AM KST Jan 3 2028 (not in schedule)', () => {
      expectClosesAt('STATIC_KRX', new TZDate(2027, 11, 30, 15, 20, 0, 0, TZ))
      jest.setSystemTime(new TZDate(2027, 11, 31, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_KRX').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_KRX', new TZDate(2028, 0, 3, 9, 0, 0, 0, TZ))
    })
  })

  describe('weekend (Friday close - Monday 9AM KST open)', () => {
    it('closes at Friday 15:20 KST (Jan 9, 2026)', () => {
      expectClosesAt('STATIC_KRX', new TZDate(2026, 0, 9, 15, 20, 0, 0, TZ))
    })

    it('reopens at Monday 9AM KST (Jan 12, 2026)', () => {
      expectOpensAt('STATIC_KRX', new TZDate(2026, 0, 12, 9, 0, 0, 0, TZ))
    })
  })

  describe('end of day (15:20 KST)', () => {
    it('closes at 15:20 KST on a weekday (Jan 12, 2026)', () => {
      expectClosesAt('STATIC_KRX', new TZDate(2026, 0, 12, 15, 20, 0, 0, TZ))
    })
  })

  describe('open', () => {
    it('is open at 10AM KST on a weekday (Jan 12, 2026)', () => {
      jest.setSystemTime(new TZDate(2026, 0, 12, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_KRX').marketStatus).toEqual(MarketStatus.OPEN)
    })

    it('is open at 2PM KST on a weekday (Jan 12, 2026)', () => {
      jest.setSystemTime(new TZDate(2026, 0, 12, 14, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_KRX').marketStatus).toEqual(MarketStatus.OPEN)
    })
  })
})
