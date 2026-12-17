import { MarketStatus } from '@chainlink/external-adapter-framework/adapter'
import { TZDate } from '@date-fns/tz'
import { getStatusFromStaticSchedule } from '../../src/source/static'
import { expectClosesAt, expectOpensAt } from './utils'

describe('getStatusFromStaticSchedule (STATIC_JPX)', () => {
  const TZ = 'Asia/Tokyo'

  beforeEach(() => {
    jest.useFakeTimers()
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  describe('holidays', () => {
    it('New Year: closes at 15:25 JST Dec 30 2026, closed Dec 31 2026 and Jan 1 2027, reopens at 9AM JST Jan 4 2027', () => {
      expectClosesAt('STATIC_JPX', new TZDate(2026, 11, 30, 15, 25, 0, 0, TZ))
      jest.setSystemTime(new TZDate(2026, 11, 31, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_JPX').marketStatus).toEqual(MarketStatus.CLOSED)
      jest.setSystemTime(new TZDate(2027, 0, 1, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_JPX').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_JPX', new TZDate(2027, 0, 4, 9, 0, 0, 0, TZ))
    })

    it('Coming of Age Day: closes at 15:25 JST Jan 8, closed all day Jan 11, reopens at 9AM JST Jan 12 2027', () => {
      expectClosesAt('STATIC_JPX', new TZDate(2027, 0, 8, 15, 25, 0, 0, TZ))
      jest.setSystemTime(new TZDate(2027, 0, 11, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_JPX').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_JPX', new TZDate(2027, 0, 12, 9, 0, 0, 0, TZ))
    })

    it('National Foundation Day: closes at 15:25 JST Feb 10, closed all day Feb 11, reopens at 9AM JST Feb 12 2027', () => {
      expectClosesAt('STATIC_JPX', new TZDate(2027, 1, 10, 15, 25, 0, 0, TZ))
      jest.setSystemTime(new TZDate(2027, 1, 11, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_JPX').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_JPX', new TZDate(2027, 1, 12, 9, 0, 0, 0, TZ))
    })

    it("Emperor's Birthday: closes at 15:25 JST Feb 22, closed all day Feb 23, reopens at 9AM JST Feb 24 2027", () => {
      expectClosesAt('STATIC_JPX', new TZDate(2027, 1, 22, 15, 25, 0, 0, TZ))
      jest.setSystemTime(new TZDate(2027, 1, 23, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_JPX').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_JPX', new TZDate(2027, 1, 24, 9, 0, 0, 0, TZ))
    })

    it('Vernal Equinox: closes at 15:25 JST Mar 19, closed all day Mar 22, reopens at 9AM JST Mar 23 2027', () => {
      expectClosesAt('STATIC_JPX', new TZDate(2027, 2, 19, 15, 25, 0, 0, TZ))
      jest.setSystemTime(new TZDate(2027, 2, 22, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_JPX').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_JPX', new TZDate(2027, 2, 23, 9, 0, 0, 0, TZ))
    })

    it('Showa Day: closes at 15:25 JST Apr 28, closed all day Apr 29, reopens at 9AM JST Apr 30 2027', () => {
      expectClosesAt('STATIC_JPX', new TZDate(2027, 3, 28, 15, 25, 0, 0, TZ))
      jest.setSystemTime(new TZDate(2027, 3, 29, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_JPX').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_JPX', new TZDate(2027, 3, 30, 9, 0, 0, 0, TZ))
    })

    it('Golden Week: closes at 15:25 JST Apr 30, closed all day May 3-5, reopens at 9AM JST May 6 2027', () => {
      expectClosesAt('STATIC_JPX', new TZDate(2027, 3, 30, 15, 25, 0, 0, TZ))
      jest.setSystemTime(new TZDate(2027, 4, 3, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_JPX').marketStatus).toEqual(MarketStatus.CLOSED)
      jest.setSystemTime(new TZDate(2027, 4, 4, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_JPX').marketStatus).toEqual(MarketStatus.CLOSED)
      jest.setSystemTime(new TZDate(2027, 4, 5, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_JPX').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_JPX', new TZDate(2027, 4, 6, 9, 0, 0, 0, TZ))
    })

    it('Marine Day: closes at 15:25 JST Jul 16, closed all day Jul 19, reopens at 9AM JST Jul 20 2027', () => {
      expectClosesAt('STATIC_JPX', new TZDate(2027, 6, 16, 15, 25, 0, 0, TZ))
      jest.setSystemTime(new TZDate(2027, 6, 19, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_JPX').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_JPX', new TZDate(2027, 6, 20, 9, 0, 0, 0, TZ))
    })

    it('Mountain Day: closes at 15:25 JST Aug 10, closed all day Aug 11, reopens at 9AM JST Aug 12 2027', () => {
      expectClosesAt('STATIC_JPX', new TZDate(2027, 7, 10, 15, 25, 0, 0, TZ))
      jest.setSystemTime(new TZDate(2027, 7, 11, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_JPX').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_JPX', new TZDate(2027, 7, 12, 9, 0, 0, 0, TZ))
    })

    it('Respect for the Aged Day + Autumnal Equinox: closed Sep 20 and Sep 23, open Sep 21-22 2027', () => {
      expectClosesAt('STATIC_JPX', new TZDate(2027, 8, 17, 15, 25, 0, 0, TZ))
      jest.setSystemTime(new TZDate(2027, 8, 20, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_JPX').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_JPX', new TZDate(2027, 8, 21, 9, 0, 0, 0, TZ))
      jest.setSystemTime(new TZDate(2027, 8, 22, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_JPX').marketStatus).toEqual(MarketStatus.OPEN)
      jest.setSystemTime(new TZDate(2027, 8, 23, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_JPX').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_JPX', new TZDate(2027, 8, 24, 9, 0, 0, 0, TZ))
    })

    it('Sports Day: closes at 15:25 JST Oct 8, closed all day Oct 11, reopens at 9AM JST Oct 12 2027', () => {
      expectClosesAt('STATIC_JPX', new TZDate(2027, 9, 8, 15, 25, 0, 0, TZ))
      jest.setSystemTime(new TZDate(2027, 9, 11, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_JPX').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_JPX', new TZDate(2027, 9, 12, 9, 0, 0, 0, TZ))
    })

    it('Culture Day: closes at 15:25 JST Nov 2, closed all day Nov 3, reopens at 9AM JST Nov 4 2027', () => {
      expectClosesAt('STATIC_JPX', new TZDate(2027, 10, 2, 15, 25, 0, 0, TZ))
      jest.setSystemTime(new TZDate(2027, 10, 3, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_JPX').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_JPX', new TZDate(2027, 10, 4, 9, 0, 0, 0, TZ))
    })

    it('Labor Thanksgiving Day: closes at 15:25 JST Nov 22, closed all day Nov 23, reopens at 9AM JST Nov 24 2027', () => {
      expectClosesAt('STATIC_JPX', new TZDate(2027, 10, 22, 15, 25, 0, 0, TZ))
      jest.setSystemTime(new TZDate(2027, 10, 23, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_JPX').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_JPX', new TZDate(2027, 10, 24, 9, 0, 0, 0, TZ))
    })

    it("New Year's Eve: closes at 15:25 JST Dec 30, closed all day Dec 31, reopens at 9AM JST Jan 4 2028", () => {
      expectClosesAt('STATIC_JPX', new TZDate(2027, 11, 30, 15, 25, 0, 0, TZ))
      jest.setSystemTime(new TZDate(2027, 11, 31, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_JPX').marketStatus).toEqual(MarketStatus.CLOSED)
      expectOpensAt('STATIC_JPX', new TZDate(2028, 0, 4, 9, 0, 0, 0, TZ))
    })
  })

  describe('weekend (Friday close - Monday 9AM JST open)', () => {
    it('closes at Friday 15:25 JST (Jan 9, 2026)', () => {
      expectClosesAt('STATIC_JPX', new TZDate(2026, 0, 9, 15, 25, 0, 0, TZ))
    })

    it('reopens at Monday 9AM JST (Jan 12, 2026)', () => {
      expectOpensAt('STATIC_JPX', new TZDate(2026, 0, 12, 9, 0, 0, 0, TZ))
    })
  })

  describe('lunch break (11:30 - 12:30 JST)', () => {
    it('closes at 11:30 and reopens at 12:30 JST on a weekday (Jan 12, 2026)', () => {
      expectClosesAt('STATIC_JPX', new TZDate(2026, 0, 12, 11, 30, 0, 0, TZ))
      expectOpensAt('STATIC_JPX', new TZDate(2026, 0, 12, 12, 30, 0, 0, TZ))
    })
  })

  describe('end of day (15:25 JST)', () => {
    it('closes at 15:25 JST on a weekday (Jan 12, 2026)', () => {
      expectClosesAt('STATIC_JPX', new TZDate(2026, 0, 12, 15, 25, 0, 0, TZ))
    })
  })

  describe('open', () => {
    it('is open at 10AM JST on a weekday (Jan 12, 2026)', () => {
      jest.setSystemTime(new TZDate(2026, 0, 12, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_JPX').marketStatus).toEqual(MarketStatus.OPEN)
    })

    it('is open at 1PM JST on a weekday (Jan 12, 2026)', () => {
      jest.setSystemTime(new TZDate(2026, 0, 12, 13, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_JPX').marketStatus).toEqual(MarketStatus.OPEN)
    })
  })
})
