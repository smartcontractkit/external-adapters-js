import { MarketStatus } from '@chainlink/external-adapter-framework/adapter'
import { TZDate } from '@date-fns/tz'
import { getStatusFromStaticSchedule } from '../../src/source/static'
import { expectClosesAt, expectOpensAt } from './utils'

describe('getStatusFromStaticSchedule (STATIC_HKEX)', () => {
  const TZ = 'Asia/Hong_Kong'

  beforeEach(() => {
    jest.useFakeTimers()
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  describe('holidays (HOLIDAY_SCHEDULE in static-hkex.ts)', () => {
    describe('Dec 24, 2026: half day (morning session only, closes 12:00 HKT)', () => {
      it('is open at 10:00 HKT on Dec 24, 2026', () => {
        jest.setSystemTime(new TZDate(2026, 11, 24, 10, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_HKEX').marketStatus).toEqual(MarketStatus.OPEN)
      })

      it('closes at 12:00 HKT on Dec 24, 2026', () => {
        expectClosesAt('STATIC_HKEX', new TZDate(2026, 11, 24, 12, 0, 0, 0, TZ))
      })

      it('stays closed through the afternoon session on Dec 24, 2026', () => {
        jest.setSystemTime(new TZDate(2026, 11, 24, 14, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_HKEX').marketStatus).toEqual(MarketStatus.CLOSED)
      })
    })

    it('Dec 25, 2026: closed Dec 25 10:00, reopens at 9:30AM HKT Dec 28 2026', () => {
      jest.setSystemTime(new TZDate(2026, 11, 25, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_HKEX').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_HKEX', new TZDate(2026, 11, 28, 9, 30, 0, 0, TZ))
    })

    describe('Dec 31, 2026: half day (morning session only, closes 12:00 HKT)', () => {
      it('is open at 10:00 HKT on Dec 31, 2026', () => {
        jest.setSystemTime(new TZDate(2026, 11, 31, 10, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_HKEX').marketStatus).toEqual(MarketStatus.OPEN)
      })

      it('closes at 12:00 HKT on Dec 31, 2026', () => {
        expectClosesAt('STATIC_HKEX', new TZDate(2026, 11, 31, 12, 0, 0, 0, TZ))
      })

      it('stays closed through the afternoon session, reopens at 9:30AM HKT Jan 4 2027', () => {
        jest.setSystemTime(new TZDate(2026, 11, 31, 14, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_HKEX').marketStatus).toEqual(MarketStatus.CLOSED)
        expectOpensAt('STATIC_HKEX', new TZDate(2027, 0, 4, 9, 30, 0, 0, TZ))
      })
    })

    it('Jan 1, 2027: closed Jan 1 10:00, reopens at 9:30AM HKT Jan 4 2027', () => {
      jest.setSystemTime(new TZDate(2027, 0, 1, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_HKEX').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_HKEX', new TZDate(2027, 0, 4, 9, 30, 0, 0, TZ))
    })

    describe('Feb 5, 2027: Lunar New Year Eve half day (morning session only, closes 12:00 HKT)', () => {
      it('is open at 10:00 HKT on Feb 5, 2027', () => {
        jest.setSystemTime(new TZDate(2027, 1, 5, 10, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_HKEX').marketStatus).toEqual(MarketStatus.OPEN)
      })

      it('closes at 12:00 HKT on Feb 5, 2027', () => {
        expectClosesAt('STATIC_HKEX', new TZDate(2027, 1, 5, 12, 0, 0, 0, TZ))
      })

      it('stays closed through the afternoon session on Feb 5, 2027', () => {
        jest.setSystemTime(new TZDate(2027, 1, 5, 14, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_HKEX').marketStatus).toEqual(MarketStatus.CLOSED)
      })
    })

    it('Feb 8–9: closed Feb 8–9 10:00, reopens at 9:30AM HKT Feb 10 2027', () => {
      jest.setSystemTime(new TZDate(2027, 1, 8, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_HKEX').marketStatus).toEqual(MarketStatus.CLOSED)
      jest.setSystemTime(new TZDate(2027, 1, 9, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_HKEX').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_HKEX', new TZDate(2027, 1, 10, 9, 30, 0, 0, TZ))
    })

    it('Good Friday + Easter Monday: closes at 16:00 HKT Mar 25, closed Mar 26 & 29, reopens at 9:30AM HKT Mar 30 2027', () => {
      expectClosesAt('STATIC_HKEX', new TZDate(2027, 2, 25, 16, 0, 0, 0, TZ))
      jest.setSystemTime(new TZDate(2027, 2, 26, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_HKEX').marketStatus).toEqual(MarketStatus.CLOSED)
      jest.setSystemTime(new TZDate(2027, 2, 29, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_HKEX').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_HKEX', new TZDate(2027, 2, 30, 9, 30, 0, 0, TZ))
    })

    it('Apr 5: closes at 16:00 HKT Apr 2, closed Apr 5 10:00, reopens at 9:30AM HKT Apr 6 2027', () => {
      expectClosesAt('STATIC_HKEX', new TZDate(2027, 3, 2, 16, 0, 0, 0, TZ))
      jest.setSystemTime(new TZDate(2027, 3, 5, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_HKEX').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_HKEX', new TZDate(2027, 3, 6, 9, 30, 0, 0, TZ))
    })

    it('May 13: closes at 16:00 HKT May 12, closed May 13 10:00, reopens at 9:30AM HKT May 14 2027', () => {
      expectClosesAt('STATIC_HKEX', new TZDate(2027, 4, 12, 16, 0, 0, 0, TZ))
      jest.setSystemTime(new TZDate(2027, 4, 13, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_HKEX').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_HKEX', new TZDate(2027, 4, 14, 9, 30, 0, 0, TZ))
    })

    it('Jun 9: closes at 16:00 HKT Jun 8, closed Jun 9 10:00, reopens at 9:30AM HKT Jun 10 2027', () => {
      expectClosesAt('STATIC_HKEX', new TZDate(2027, 5, 8, 16, 0, 0, 0, TZ))
      jest.setSystemTime(new TZDate(2027, 5, 9, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_HKEX').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_HKEX', new TZDate(2027, 5, 10, 9, 30, 0, 0, TZ))
    })

    it('Jul 1: closes at 16:00 HKT Jun 30, closed Jul 1 10:00, reopens at 9:30AM HKT Jul 2 2027', () => {
      expectClosesAt('STATIC_HKEX', new TZDate(2027, 5, 30, 16, 0, 0, 0, TZ))
      jest.setSystemTime(new TZDate(2027, 6, 1, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_HKEX').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_HKEX', new TZDate(2027, 6, 2, 9, 30, 0, 0, TZ))
    })

    it('Sep 16: closes at 16:00 HKT Sep 15, closed Sep 16 10:00, reopens at 9:30AM HKT Sep 17 2027', () => {
      expectClosesAt('STATIC_HKEX', new TZDate(2027, 8, 15, 16, 0, 0, 0, TZ))
      jest.setSystemTime(new TZDate(2027, 8, 16, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_HKEX').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_HKEX', new TZDate(2027, 8, 17, 9, 30, 0, 0, TZ))
    })

    it('Oct 1: closes at 16:00 HKT Sep 30, closed Oct 1 10:00, reopens at 9:30AM HKT Oct 4 2027', () => {
      expectClosesAt('STATIC_HKEX', new TZDate(2027, 8, 30, 16, 0, 0, 0, TZ))
      jest.setSystemTime(new TZDate(2027, 9, 1, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_HKEX').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_HKEX', new TZDate(2027, 9, 4, 9, 30, 0, 0, TZ))
    })

    it('Oct 8: closes at 16:00 HKT Oct 7, closed Oct 8 10:00, reopens at 9:30AM HKT Oct 11 2027', () => {
      expectClosesAt('STATIC_HKEX', new TZDate(2027, 9, 7, 16, 0, 0, 0, TZ))
      jest.setSystemTime(new TZDate(2027, 9, 8, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_HKEX').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_HKEX', new TZDate(2027, 9, 11, 9, 30, 0, 0, TZ))
    })

    describe('Dec 24: half day (morning session only, closes 12:00 HKT)', () => {
      it('is open at 10:00 HKT on Dec 24, 2027', () => {
        jest.setSystemTime(new TZDate(2027, 11, 24, 10, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_HKEX').marketStatus).toEqual(MarketStatus.OPEN)
      })

      it('closes at 12:00 HKT on Dec 24, 2027', () => {
        expectClosesAt('STATIC_HKEX', new TZDate(2027, 11, 24, 12, 0, 0, 0, TZ))
      })

      it('stays closed through the afternoon session on Dec 24, 2027', () => {
        jest.setSystemTime(new TZDate(2027, 11, 24, 14, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_HKEX').marketStatus).toEqual(MarketStatus.CLOSED)
      })
    })

    it('Dec 27: closed Dec 27 10:00, reopens at 9:30AM HKT Dec 28 2027', () => {
      jest.setSystemTime(new TZDate(2027, 11, 27, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_HKEX').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_HKEX', new TZDate(2027, 11, 28, 9, 30, 0, 0, TZ))
    })

    describe('Dec 31: half day (morning session only, closes 12:00 HKT)', () => {
      it('is open at 10:00 HKT on Dec 31, 2027', () => {
        jest.setSystemTime(new TZDate(2027, 11, 31, 10, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_HKEX').marketStatus).toEqual(MarketStatus.OPEN)
      })

      it('closes at 12:00 HKT on Dec 31, 2027', () => {
        expectClosesAt('STATIC_HKEX', new TZDate(2027, 11, 31, 12, 0, 0, 0, TZ))
      })

      it('stays closed through the afternoon session, reopens at 9:30AM HKT Jan 3 2028 (not in schedule)', () => {
        jest.setSystemTime(new TZDate(2027, 11, 31, 14, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_HKEX').marketStatus).toEqual(MarketStatus.CLOSED)
        expectOpensAt('STATIC_HKEX', new TZDate(2028, 0, 3, 9, 30, 0, 0, TZ))
      })
    })
  })

  describe('weekend (Friday close - Monday 9:30AM HKT open)', () => {
    it('closes at Friday 16:00 HKT (Jan 9, 2026)', () => {
      expectClosesAt('STATIC_HKEX', new TZDate(2026, 0, 9, 16, 0, 0, 0, TZ))
    })

    it('reopens at Monday 9:30AM HKT (Jan 12, 2026)', () => {
      expectOpensAt('STATIC_HKEX', new TZDate(2026, 0, 12, 9, 30, 0, 0, TZ))
    })
  })

  describe('pre-opening auction (9:00 - 9:30 HKT)', () => {
    it('is closed at 9:00 HKT on a weekday (Jan 12, 2026)', () => {
      jest.setSystemTime(new TZDate(2026, 0, 12, 9, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_HKEX').marketStatus).toEqual(MarketStatus.CLOSED)
    })

    it('opens at 9:30 HKT on a weekday (Jan 12, 2026)', () => {
      expectOpensAt('STATIC_HKEX', new TZDate(2026, 0, 12, 9, 30, 0, 0, TZ))
    })
  })

  describe('lunch break (12:00 - 13:00 HKT)', () => {
    it('closes at 12:00 HKT on a weekday (Jan 12, 2026)', () => {
      expectClosesAt('STATIC_HKEX', new TZDate(2026, 0, 12, 12, 0, 0, 0, TZ))
    })

    it('reopens at 13:00 HKT on a weekday (Jan 12, 2026)', () => {
      expectOpensAt('STATIC_HKEX', new TZDate(2026, 0, 12, 13, 0, 0, 0, TZ))
    })
  })

  describe('end of day (16:00 HKT, closing auction 16:00 - 16:10 is closed)', () => {
    it('closes at 16:00 HKT on a weekday (Jan 12, 2026)', () => {
      expectClosesAt('STATIC_HKEX', new TZDate(2026, 0, 12, 16, 0, 0, 0, TZ))
    })

    it('is closed at 16:05 HKT on a weekday (Jan 12, 2026)', () => {
      jest.setSystemTime(new TZDate(2026, 0, 12, 16, 5, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_HKEX').marketStatus).toEqual(MarketStatus.CLOSED)
    })
  })

  describe('open', () => {
    it('is open at 10AM HKT on a weekday (Jan 12, 2026)', () => {
      jest.setSystemTime(new TZDate(2026, 0, 12, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_HKEX').marketStatus).toEqual(MarketStatus.OPEN)
    })

    it('is open at 2PM HKT on a weekday (Jan 12, 2026)', () => {
      jest.setSystemTime(new TZDate(2026, 0, 12, 14, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_HKEX').marketStatus).toEqual(MarketStatus.OPEN)
    })
  })
})
