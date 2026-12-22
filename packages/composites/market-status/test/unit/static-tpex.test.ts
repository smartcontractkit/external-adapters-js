import { MarketStatus } from '@chainlink/external-adapter-framework/adapter'
import { TZDate } from '@date-fns/tz'
import { getStatusFromStaticSchedule } from '../../src/source/static'
import { expectClosesAt, expectOpensAt } from './utils'

describe('getStatusFromStaticSchedule (STATIC_TPEX)', () => {
  const TZ = 'Asia/Taipei'

  beforeEach(() => {
    jest.useFakeTimers()
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  describe('holidays', () => {
    it('New Year: closes at 13:25 CST Dec 31 2026, closed all day Jan 1 2027, reopens at 9AM CST Jan 4 2027', () => {
      expectClosesAt('STATIC_TPEX', new TZDate(2026, 11, 31, 13, 25, 0, 0, TZ))
      jest.setSystemTime(new TZDate(2027, 0, 1, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_TPEX').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_TPEX', new TZDate(2027, 0, 4, 9, 0, 0, 0, TZ))
    })

    it('Chinese New Year: closes at 13:25 CST Feb 1, closed Feb 2-5 and Feb 8-10, reopens at 9AM CST Feb 11 2027', () => {
      expectClosesAt('STATIC_TPEX', new TZDate(2027, 1, 1, 13, 25, 0, 0, TZ))
      for (const day of [2, 3, 4, 5, 8, 9, 10]) {
        jest.setSystemTime(new TZDate(2027, 1, day, 10, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_TPEX').marketStatus).toEqual(MarketStatus.CLOSED)
      }
      expectOpensAt('STATIC_TPEX', new TZDate(2027, 1, 11, 9, 0, 0, 0, TZ))
    })

    it('Peace Day: closes at 13:25 CST Feb 26, closed all day Mar 1, reopens at 9AM CST Mar 2 2027', () => {
      expectClosesAt('STATIC_TPEX', new TZDate(2027, 1, 26, 13, 25, 0, 0, TZ))
      jest.setSystemTime(new TZDate(2027, 2, 1, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_TPEX').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_TPEX', new TZDate(2027, 2, 2, 9, 0, 0, 0, TZ))
    })

    it("Qingming Festival + Children's Day: closes at 13:25 CST Apr 2, closed Apr 5-6, reopens at 9AM CST Apr 7 2027", () => {
      expectClosesAt('STATIC_TPEX', new TZDate(2027, 3, 2, 13, 25, 0, 0, TZ))
      for (const day of [5, 6]) {
        jest.setSystemTime(new TZDate(2027, 3, day, 10, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_TPEX').marketStatus).toEqual(MarketStatus.CLOSED)
      }
      expectOpensAt('STATIC_TPEX', new TZDate(2027, 3, 7, 9, 0, 0, 0, TZ))
    })

    it('Labour Day: closes at 13:25 CST Apr 29, closed all day Apr 30, reopens at 9AM CST May 3 2027', () => {
      expectClosesAt('STATIC_TPEX', new TZDate(2027, 3, 29, 13, 25, 0, 0, TZ))
      jest.setSystemTime(new TZDate(2027, 3, 30, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_TPEX').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_TPEX', new TZDate(2027, 4, 3, 9, 0, 0, 0, TZ))
    })

    it('Dragon Boat Festival: closes at 13:25 CST Jun 8, closed all day Jun 9, reopens at 9AM CST Jun 10 2027', () => {
      expectClosesAt('STATIC_TPEX', new TZDate(2027, 5, 8, 13, 25, 0, 0, TZ))
      jest.setSystemTime(new TZDate(2027, 5, 9, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_TPEX').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_TPEX', new TZDate(2027, 5, 10, 9, 0, 0, 0, TZ))
    })

    it('Mid-Autumn Festival: closes at 13:25 CST Sep 14, closed all day Sep 15, reopens at 9AM CST Sep 16 2027', () => {
      expectClosesAt('STATIC_TPEX', new TZDate(2027, 8, 14, 13, 25, 0, 0, TZ))
      jest.setSystemTime(new TZDate(2027, 8, 15, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_TPEX').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_TPEX', new TZDate(2027, 8, 16, 9, 0, 0, 0, TZ))
    })

    it("Teachers' Day: closes at 13:25 CST Sep 27, closed all day Sep 28, reopens at 9AM CST Sep 29 2027", () => {
      expectClosesAt('STATIC_TPEX', new TZDate(2027, 8, 27, 13, 25, 0, 0, TZ))
      jest.setSystemTime(new TZDate(2027, 8, 28, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_TPEX').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_TPEX', new TZDate(2027, 8, 29, 9, 0, 0, 0, TZ))
    })

    it('National Day: closes at 13:25 CST Oct 8, closed all day Oct 11, reopens at 9AM CST Oct 12 2027', () => {
      expectClosesAt('STATIC_TPEX', new TZDate(2027, 9, 8, 13, 25, 0, 0, TZ))
      jest.setSystemTime(new TZDate(2027, 9, 11, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_TPEX').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_TPEX', new TZDate(2027, 9, 12, 9, 0, 0, 0, TZ))
    })

    it('Restoration Day: closes at 13:25 CST Oct 22, closed all day Oct 25, reopens at 9AM CST Oct 26 2027', () => {
      expectClosesAt('STATIC_TPEX', new TZDate(2027, 9, 22, 13, 25, 0, 0, TZ))
      jest.setSystemTime(new TZDate(2027, 9, 25, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_TPEX').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_TPEX', new TZDate(2027, 9, 26, 9, 0, 0, 0, TZ))
    })

    it('Christmas 2026: closes at 13:25 CST Dec 24, closed all day Dec 25, reopens at 9AM CST Dec 28 2026', () => {
      expectClosesAt('STATIC_TPEX', new TZDate(2026, 11, 24, 13, 25, 0, 0, TZ))
      jest.setSystemTime(new TZDate(2026, 11, 25, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_TPEX').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_TPEX', new TZDate(2026, 11, 28, 9, 0, 0, 0, TZ))
    })
  })

  describe('weekend (Friday close - Monday 9AM CST open)', () => {
    it('closes at Friday 13:25 CST (Jan 9, 2026)', () => {
      expectClosesAt('STATIC_TPEX', new TZDate(2026, 0, 9, 13, 25, 0, 0, TZ))
    })

    it('reopens at Monday 9AM CST (Jan 12, 2026)', () => {
      expectOpensAt('STATIC_TPEX', new TZDate(2026, 0, 12, 9, 0, 0, 0, TZ))
    })
  })

  describe('end of day (13:25 CST)', () => {
    it('closes at 13:25 CST on a weekday (Jan 12, 2026)', () => {
      expectClosesAt('STATIC_TPEX', new TZDate(2026, 0, 12, 13, 25, 0, 0, TZ))
    })
  })

  describe('open', () => {
    it('is open at 10AM CST on a weekday (Jan 12, 2026)', () => {
      jest.setSystemTime(new TZDate(2026, 0, 12, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_TPEX').marketStatus).toEqual(MarketStatus.OPEN)
    })

    it('is open at 12PM CST on a weekday (Jan 12, 2026)', () => {
      jest.setSystemTime(new TZDate(2026, 0, 12, 12, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_TPEX').marketStatus).toEqual(MarketStatus.OPEN)
    })
  })
})
