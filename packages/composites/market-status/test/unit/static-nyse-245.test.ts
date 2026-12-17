import { TwentyfourFiveMarketStatus } from '@chainlink/external-adapter-framework/adapter'
import { TZDate } from '@date-fns/tz'
import { getStatusFromStaticSchedule } from '../../src/source/static'

describe('getStatusFromStaticSchedule (STATIC_NYSE_245)', () => {
  const WEEKEND = '520-020:America/New_York'
  const TZ = 'America/New_York'

  beforeEach(() => {
    jest.useFakeTimers()
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  describe('holidays', () => {
    describe('full day holidays', () => {
      it('returns WEEKEND status for New Year holiday (Dec 31, 2026 8PM - Jan 1, 2027 8PM ET)', () => {
        jest.setSystemTime(new TZDate(2027, 0, 1, 10, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_NYSE_245', WEEKEND).marketStatus).toEqual(
          TwentyfourFiveMarketStatus.WEEKEND,
        )
      })

      it('returns WEEKEND status for Martin Luther King Jr. Day (Jan 18, 2027)', () => {
        jest.setSystemTime(new TZDate(2027, 0, 18, 12, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_NYSE_245', WEEKEND).marketStatus).toEqual(
          TwentyfourFiveMarketStatus.WEEKEND,
        )
      })

      it('returns WEEKEND status for Presidents Day (Feb 15, 2027)', () => {
        jest.setSystemTime(new TZDate(2027, 1, 15, 10, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_NYSE_245', WEEKEND).marketStatus).toEqual(
          TwentyfourFiveMarketStatus.WEEKEND,
        )
      })

      it('returns WEEKEND status for Good Friday (Mar 26, 2027)', () => {
        jest.setSystemTime(new TZDate(2027, 2, 26, 10, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_NYSE_245', WEEKEND).marketStatus).toEqual(
          TwentyfourFiveMarketStatus.WEEKEND,
        )
      })

      it('returns WEEKEND status for Memorial Day (May 31, 2027)', () => {
        jest.setSystemTime(new TZDate(2027, 4, 31, 12, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_NYSE_245', WEEKEND).marketStatus).toEqual(
          TwentyfourFiveMarketStatus.WEEKEND,
        )
      })

      it('returns WEEKEND status for Juneteenth (Jun 18, 2027)', () => {
        jest.setSystemTime(new TZDate(2027, 5, 18, 12, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_NYSE_245', WEEKEND).marketStatus).toEqual(
          TwentyfourFiveMarketStatus.WEEKEND,
        )
      })

      it('returns WEEKEND status for Independence Day observed (Jul 5, 2027)', () => {
        jest.setSystemTime(new TZDate(2027, 6, 5, 12, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_NYSE_245', WEEKEND).marketStatus).toEqual(
          TwentyfourFiveMarketStatus.WEEKEND,
        )
      })

      it('returns WEEKEND status for Labor Day (Sep 6, 2027)', () => {
        jest.setSystemTime(new TZDate(2027, 8, 6, 12, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_NYSE_245', WEEKEND).marketStatus).toEqual(
          TwentyfourFiveMarketStatus.WEEKEND,
        )
      })

      it('returns WEEKEND status for Thanksgiving Day (Nov 25, 2027)', () => {
        jest.setSystemTime(new TZDate(2027, 10, 25, 12, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_NYSE_245', WEEKEND).marketStatus).toEqual(
          TwentyfourFiveMarketStatus.WEEKEND,
        )
      })

      it('returns WEEKEND status for Christmas observed (Dec 24, 2027)', () => {
        jest.setSystemTime(new TZDate(2027, 11, 24, 12, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_NYSE_245', WEEKEND).marketStatus).toEqual(
          TwentyfourFiveMarketStatus.WEEKEND,
        )
      })
    })

    describe('early close holidays', () => {
      it('returns POST_MARKET status for Christmas Eve early close (Dec 24, 2026 1PM-5PM ET)', () => {
        jest.setSystemTime(new TZDate(2026, 11, 24, 14, 30, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_NYSE_245', WEEKEND).marketStatus).toEqual(
          TwentyfourFiveMarketStatus.POST_MARKET,
        )
      })

      it('returns POST_MARKET status for day after Thanksgiving early close (Nov 26, 2027 1PM-5PM ET)', () => {
        jest.setSystemTime(new TZDate(2027, 10, 26, 15, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_NYSE_245', WEEKEND).marketStatus).toEqual(
          TwentyfourFiveMarketStatus.POST_MARKET,
        )
      })

      it('returns WEEKEND status for day after Thanksgiving after early close (Nov 26, 2027 5PM-8PM ET)', () => {
        jest.setSystemTime(new TZDate(2027, 10, 26, 18, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_NYSE_245', WEEKEND).marketStatus).toEqual(
          TwentyfourFiveMarketStatus.WEEKEND,
        )
      })
    })
  })

  describe('weekday', () => {
    describe('OVERNIGHT', () => {
      it('returns OVERNIGHT status before 4:00 AM ET', () => {
        jest.setSystemTime(new TZDate(2026, 0, 15, 2, 30, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_NYSE_245', WEEKEND).marketStatus).toEqual(
          TwentyfourFiveMarketStatus.OVERNIGHT,
        )
      })

      it('returns OVERNIGHT status at 3:59 AM ET', () => {
        jest.setSystemTime(new TZDate(2026, 0, 15, 3, 59, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_NYSE_245', WEEKEND).marketStatus).toEqual(
          TwentyfourFiveMarketStatus.OVERNIGHT,
        )
      })

      it('returns OVERNIGHT status at 8:00 PM ET', () => {
        jest.setSystemTime(new TZDate(2026, 0, 15, 20, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_NYSE_245', WEEKEND).marketStatus).toEqual(
          TwentyfourFiveMarketStatus.OVERNIGHT,
        )
      })

      it('returns OVERNIGHT status at 11:59 PM ET', () => {
        jest.setSystemTime(new TZDate(2026, 0, 15, 23, 59, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_NYSE_245', WEEKEND).marketStatus).toEqual(
          TwentyfourFiveMarketStatus.OVERNIGHT,
        )
      })
    })

    describe('PRE_MARKET', () => {
      it('returns PRE_MARKET status at 4:00 AM ET', () => {
        jest.setSystemTime(new TZDate(2026, 0, 15, 4, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_NYSE_245', WEEKEND).marketStatus).toEqual(
          TwentyfourFiveMarketStatus.PRE_MARKET,
        )
      })

      it('returns PRE_MARKET status at 9:29 AM ET', () => {
        jest.setSystemTime(new TZDate(2026, 0, 15, 9, 29, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_NYSE_245', WEEKEND).marketStatus).toEqual(
          TwentyfourFiveMarketStatus.PRE_MARKET,
        )
      })
    })

    describe('REGULAR', () => {
      it('returns REGULAR status at 9:30 AM ET', () => {
        jest.setSystemTime(new TZDate(2026, 0, 15, 9, 30, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_NYSE_245', WEEKEND).marketStatus).toEqual(
          TwentyfourFiveMarketStatus.REGULAR,
        )
      })

      it('returns REGULAR status at 12:00 PM ET', () => {
        jest.setSystemTime(new TZDate(2026, 0, 15, 12, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_NYSE_245', WEEKEND).marketStatus).toEqual(
          TwentyfourFiveMarketStatus.REGULAR,
        )
      })

      it('returns REGULAR status at 3:59 PM ET', () => {
        jest.setSystemTime(new TZDate(2026, 0, 15, 15, 59, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_NYSE_245', WEEKEND).marketStatus).toEqual(
          TwentyfourFiveMarketStatus.REGULAR,
        )
      })
    })

    describe('POST_MARKET', () => {
      it('returns POST_MARKET status at 4:00 PM ET', () => {
        jest.setSystemTime(new TZDate(2026, 0, 15, 16, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_NYSE_245', WEEKEND).marketStatus).toEqual(
          TwentyfourFiveMarketStatus.POST_MARKET,
        )
      })

      it('returns POST_MARKET status at 7:59 PM ET', () => {
        jest.setSystemTime(new TZDate(2026, 0, 15, 19, 59, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_NYSE_245', WEEKEND).marketStatus).toEqual(
          TwentyfourFiveMarketStatus.POST_MARKET,
        )
      })
    })
  })

  describe('weekend', () => {
    it('returns WEEKEND status when current time is within weekend range', () => {
      jest.setSystemTime(new TZDate(2026, 0, 17, 12, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_NYSE_245', WEEKEND).marketStatus).toEqual(
        TwentyfourFiveMarketStatus.WEEKEND,
      )
    })

    it('returns WEEKEND status even during regular market hours if weekend', () => {
      jest.setSystemTime(new TZDate(2026, 0, 17, 12, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_NYSE_245', WEEKEND).marketStatus).toEqual(
        TwentyfourFiveMarketStatus.WEEKEND,
      )
    })

    it('returns WEEKEND status on Friday evening within weekend range', () => {
      jest.setSystemTime(new TZDate(2026, 0, 16, 20, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_NYSE_245', WEEKEND).marketStatus).toEqual(
        TwentyfourFiveMarketStatus.WEEKEND,
      )
    })
  })
})
