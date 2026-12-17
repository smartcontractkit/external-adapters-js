import { MarketStatus } from '@chainlink/external-adapter-framework/adapter'
import { TZDate } from '@date-fns/tz'
import { getStatusFromStaticSchedule } from '../../src/source/static'
import { expectClosesAt, expectOpensAt } from './utils'

describe('getStatusFromStaticSchedule (STATIC_ICE_EUROPE_ENERGY)', () => {
  const TZ = 'America/New_York'

  beforeEach(() => {
    jest.useFakeTimers()
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  describe('holidays (every HOLIDAY_SCHEDULE window in static-ice-europe-energy.ts)', () => {
    describe('Christmas 2026: Dec 24 2:00 PM ET – Dec 27 6:00 PM ET', () => {
      it('closes when the holiday window starts (Dec 24 2:00 PM ET)', () => {
        expectClosesAt('STATIC_ICE_EUROPE_ENERGY', new TZDate(2026, 11, 24, 14, 0, 0, 0, TZ))
      })

      it('is closed Dec 25 and Dec 27 before 6 PM ET', () => {
        jest.setSystemTime(new TZDate(2026, 11, 25, 12, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_ICE_EUROPE_ENERGY').marketStatus).toEqual(
          MarketStatus.CLOSED,
        )
        jest.setSystemTime(new TZDate(2026, 11, 27, 12, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_ICE_EUROPE_ENERGY').marketStatus).toEqual(
          MarketStatus.CLOSED,
        )
      })

      it('does not overrun the holiday window: reopens at Sun Dec 27 6:00 PM ET, the normal Sunday open', () => {
        expectOpensAt('STATIC_ICE_EUROPE_ENERGY', new TZDate(2026, 11, 27, 18, 0, 0, 0, TZ))
      })
    })

    describe('New Year 2026/2027: Dec 31 3:00 PM ET 2026 – Jan 3 6:00 PM ET 2027', () => {
      it('closes when the holiday window starts (Dec 31 3:00 PM ET)', () => {
        expectClosesAt('STATIC_ICE_EUROPE_ENERGY', new TZDate(2026, 11, 31, 15, 0, 0, 0, TZ))
      })

      it('is closed Dec 31 after 3 PM ET, Jan 1 2027, and Jan 3 before 6 PM ET', () => {
        jest.setSystemTime(new TZDate(2026, 11, 31, 16, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_ICE_EUROPE_ENERGY').marketStatus).toEqual(
          MarketStatus.CLOSED,
        )
        jest.setSystemTime(new TZDate(2027, 0, 1, 12, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_ICE_EUROPE_ENERGY').marketStatus).toEqual(
          MarketStatus.CLOSED,
        )
        jest.setSystemTime(new TZDate(2027, 0, 3, 12, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_ICE_EUROPE_ENERGY').marketStatus).toEqual(
          MarketStatus.CLOSED,
        )
      })

      it('does not overrun the holiday window: reopens at Sun Jan 3 2027 6:00 PM ET, the normal Sunday open', () => {
        expectOpensAt('STATIC_ICE_EUROPE_ENERGY', new TZDate(2027, 0, 3, 18, 0, 0, 0, TZ))
      })
    })

    describe('Good Friday: Mar 25 8:00 PM ET – Mar 26 6:00 PM ET', () => {
      it('is closed from Mar 25 8:00 PM ET through Mar 26 6:00 PM ET', () => {
        for (const t of [
          new TZDate(2027, 2, 25, 20, 0, 0, 0, TZ),
          new TZDate(2027, 2, 26, 12, 0, 0, 0, TZ),
        ]) {
          jest.setSystemTime(t.getTime())
          expect(getStatusFromStaticSchedule('STATIC_ICE_EUROPE_ENERGY').marketStatus).toEqual(
            MarketStatus.CLOSED,
          )
        }
      })

      it('does not overrun the holiday window: reopens at Sun Mar 28 6:00 PM ET, the normal Sunday open', () => {
        expectOpensAt('STATIC_ICE_EUROPE_ENERGY', new TZDate(2027, 2, 28, 18, 0, 0, 0, TZ))
      })
    })

    describe('Memorial Day: May 31 1:30 PM ET – May 31 8:00 PM ET', () => {
      it('closes when the holiday window starts (May 31 1:30 PM ET)', () => {
        expectClosesAt('STATIC_ICE_EUROPE_ENERGY', new TZDate(2027, 4, 31, 13, 30, 0, 0, TZ))
      })

      it('is closed during the window (May 31 2:00 PM ET)', () => {
        jest.setSystemTime(new TZDate(2027, 4, 31, 14, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_ICE_EUROPE_ENERGY').marketStatus).toEqual(
          MarketStatus.CLOSED,
        )
      })

      it('does not overrun the holiday window: reopens at May 31 8:00 PM ET, the normal daily pause end', () => {
        expectOpensAt('STATIC_ICE_EUROPE_ENERGY', new TZDate(2027, 4, 31, 20, 0, 0, 0, TZ))
      })

      it('is open the next day outside the window (Jun 1 noon ET)', () => {
        jest.setSystemTime(new TZDate(2027, 5, 1, 12, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_ICE_EUROPE_ENERGY').marketStatus).toEqual(
          MarketStatus.OPEN,
        )
      })
    })

    describe('Juneteenth weekend: Jun 18 1:30 PM ET – Jun 20 6:00 PM ET', () => {
      it('closes when the holiday window starts (Jun 18 1:30 PM ET)', () => {
        expectClosesAt('STATIC_ICE_EUROPE_ENERGY', new TZDate(2027, 5, 18, 13, 30, 0, 0, TZ))
      })

      it('is closed Fri Jun 18 afternoon, Sat Jun 19, and Sun Jun 20 before 6 PM ET', () => {
        jest.setSystemTime(new TZDate(2027, 5, 18, 14, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_ICE_EUROPE_ENERGY').marketStatus).toEqual(
          MarketStatus.CLOSED,
        )
        jest.setSystemTime(new TZDate(2027, 5, 19, 12, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_ICE_EUROPE_ENERGY').marketStatus).toEqual(
          MarketStatus.CLOSED,
        )
        jest.setSystemTime(new TZDate(2027, 5, 20, 12, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_ICE_EUROPE_ENERGY').marketStatus).toEqual(
          MarketStatus.CLOSED,
        )
      })

      it('does not overrun the holiday window: reopens at Sun Jun 20 6:00 PM ET, the normal Sunday open', () => {
        expectOpensAt('STATIC_ICE_EUROPE_ENERGY', new TZDate(2027, 5, 20, 18, 0, 0, 0, TZ))
      })
    })

    describe('Independence Day (observed): Jul 5 1:30 PM ET – Jul 5 8:00 PM ET', () => {
      it('closes when the holiday window starts (Jul 5 1:30 PM ET)', () => {
        expectClosesAt('STATIC_ICE_EUROPE_ENERGY', new TZDate(2027, 6, 5, 13, 30, 0, 0, TZ))
      })

      it('is closed during the window (Jul 5 2:00 PM ET)', () => {
        jest.setSystemTime(new TZDate(2027, 6, 5, 14, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_ICE_EUROPE_ENERGY').marketStatus).toEqual(
          MarketStatus.CLOSED,
        )
      })

      it('does not overrun the holiday window: reopens at Jul 5 8:00 PM ET, the normal daily pause end', () => {
        expectOpensAt('STATIC_ICE_EUROPE_ENERGY', new TZDate(2027, 6, 5, 20, 0, 0, 0, TZ))
      })

      it('is open the next day outside the window (Jul 6 noon ET)', () => {
        jest.setSystemTime(new TZDate(2027, 6, 6, 12, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_ICE_EUROPE_ENERGY').marketStatus).toEqual(
          MarketStatus.OPEN,
        )
      })
    })

    describe('Labor Day: Sep 6 1:30 PM ET – Sep 6 8:00 PM ET', () => {
      it('closes when the holiday window starts (Sep 6 1:30 PM ET)', () => {
        expectClosesAt('STATIC_ICE_EUROPE_ENERGY', new TZDate(2027, 8, 6, 13, 30, 0, 0, TZ))
      })

      it('is closed during the window (Sep 6 2:00 PM ET)', () => {
        jest.setSystemTime(new TZDate(2027, 8, 6, 14, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_ICE_EUROPE_ENERGY').marketStatus).toEqual(
          MarketStatus.CLOSED,
        )
      })

      it('does not overrun the holiday window: reopens at Sep 6 8:00 PM ET, the normal daily pause end', () => {
        expectOpensAt('STATIC_ICE_EUROPE_ENERGY', new TZDate(2027, 8, 6, 20, 0, 0, 0, TZ))
      })

      it('is open the next day outside the window (Sep 7 noon ET)', () => {
        jest.setSystemTime(new TZDate(2027, 8, 7, 12, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_ICE_EUROPE_ENERGY').marketStatus).toEqual(
          MarketStatus.OPEN,
        )
      })
    })

    describe('Thanksgiving (Nov 25) + day after (Nov 26 3:00 PM – Nov 27 6:00 PM ET)', () => {
      it('closes when the Thanksgiving window starts (Nov 25 1:30 PM ET)', () => {
        expectClosesAt('STATIC_ICE_EUROPE_ENERGY', new TZDate(2027, 10, 25, 13, 30, 0, 0, TZ))
      })

      it('is closed during the Thanksgiving window (Nov 25 2:00 PM ET)', () => {
        jest.setSystemTime(new TZDate(2027, 10, 25, 14, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_ICE_EUROPE_ENERGY').marketStatus).toEqual(
          MarketStatus.CLOSED,
        )
      })

      it('does not overrun the holiday window: reopens at Nov 25 8:00 PM ET, the normal daily pause end', () => {
        expectOpensAt('STATIC_ICE_EUROPE_ENERGY', new TZDate(2027, 10, 25, 20, 0, 0, 0, TZ))
      })

      it('is open after Thanksgiving before the Black Friday window (Nov 26 2:00 PM ET)', () => {
        jest.setSystemTime(new TZDate(2027, 10, 26, 14, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_ICE_EUROPE_ENERGY').marketStatus).toEqual(
          MarketStatus.OPEN,
        )
      })

      it('closes when the Black Friday window starts (Nov 26 3:00 PM ET)', () => {
        expectClosesAt('STATIC_ICE_EUROPE_ENERGY', new TZDate(2027, 10, 26, 15, 0, 0, 0, TZ))
      })

      it('is closed during the Black Friday window (Nov 26 4:00 PM and Nov 27 noon ET)', () => {
        jest.setSystemTime(new TZDate(2027, 10, 26, 16, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_ICE_EUROPE_ENERGY').marketStatus).toEqual(
          MarketStatus.CLOSED,
        )
        jest.setSystemTime(new TZDate(2027, 10, 27, 12, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_ICE_EUROPE_ENERGY').marketStatus).toEqual(
          MarketStatus.CLOSED,
        )
      })

      it('is closed Nov 27 6:00 PM ET (holiday ends then, but 2027-11-27 is Saturday — still Fri–Sun weekly close)', () => {
        jest.setSystemTime(new TZDate(2027, 10, 27, 18, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_ICE_EUROPE_ENERGY').marketStatus).toEqual(
          MarketStatus.CLOSED,
        )
      })

      it('opens at 6:00 PM ET on Sun Nov 28, 2027 (first regular reopen after Black Friday window + weekend)', () => {
        expectOpensAt('STATIC_ICE_EUROPE_ENERGY', new TZDate(2027, 10, 28, 18, 0, 0, 0, TZ))
      })
    })

    describe('Christmas (observed): Dec 24 8:00 AM ET – Dec 26 6:00 PM ET', () => {
      it('closes when the holiday window starts (Dec 24 8:00 AM ET)', () => {
        expectClosesAt('STATIC_ICE_EUROPE_ENERGY', new TZDate(2027, 11, 24, 8, 0, 0, 0, TZ))
      })

      it('is closed Dec 25 and Dec 26 before 6 PM ET', () => {
        jest.setSystemTime(new TZDate(2027, 11, 25, 12, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_ICE_EUROPE_ENERGY').marketStatus).toEqual(
          MarketStatus.CLOSED,
        )
        jest.setSystemTime(new TZDate(2027, 11, 26, 12, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_ICE_EUROPE_ENERGY').marketStatus).toEqual(
          MarketStatus.CLOSED,
        )
      })

      it('does not overrun the holiday window: reopens at Sun Dec 26 6:00 PM ET, the normal Sunday open', () => {
        expectOpensAt('STATIC_ICE_EUROPE_ENERGY', new TZDate(2027, 11, 26, 18, 0, 0, 0, TZ))
      })
    })

    describe('New Year (observed): Dec 31 3:00 PM ET 2027 – Jan 2 6:00 PM ET 2028', () => {
      it('closes when the holiday window starts (Dec 31 3:00 PM ET)', () => {
        expectClosesAt('STATIC_ICE_EUROPE_ENERGY', new TZDate(2027, 11, 31, 15, 0, 0, 0, TZ))
      })

      it('is closed Dec 31 after 3 PM ET, Jan 1 2028, and Jan 2 before 6 PM ET', () => {
        jest.setSystemTime(new TZDate(2027, 11, 31, 16, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_ICE_EUROPE_ENERGY').marketStatus).toEqual(
          MarketStatus.CLOSED,
        )
        jest.setSystemTime(new TZDate(2028, 0, 1, 12, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_ICE_EUROPE_ENERGY').marketStatus).toEqual(
          MarketStatus.CLOSED,
        )
        jest.setSystemTime(new TZDate(2028, 0, 2, 12, 0, 0, 0, TZ).getTime())
        expect(getStatusFromStaticSchedule('STATIC_ICE_EUROPE_ENERGY').marketStatus).toEqual(
          MarketStatus.CLOSED,
        )
      })

      it('does not overrun the holiday window: reopens at Sun Jan 2 2028 6:00 PM ET, the normal Sunday open', () => {
        expectOpensAt('STATIC_ICE_EUROPE_ENERGY', new TZDate(2028, 0, 2, 18, 0, 0, 0, TZ))
      })
    })
  })

  describe('weekend (Friday 6PM ET – Sunday 6PM ET)', () => {
    it('closes at Friday 6:00 PM ET (Jan 9, 2026)', () => {
      expectClosesAt('STATIC_ICE_EUROPE_ENERGY', new TZDate(2026, 0, 9, 18, 0, 0, 0, TZ))
    })

    it('reopens at Sunday 6:00 PM ET (Jan 11, 2026)', () => {
      expectOpensAt('STATIC_ICE_EUROPE_ENERGY', new TZDate(2026, 0, 11, 18, 0, 0, 0, TZ))
    })

    it('is closed at Saturday noon ET (Jan 10, 2026)', () => {
      jest.setSystemTime(new TZDate(2026, 0, 10, 12, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_ICE_EUROPE_ENERGY').marketStatus).toEqual(
        MarketStatus.CLOSED,
      )
    })
  })

  describe('daily pause (6:00 PM – 8:00 PM ET Mon–Thu; Sunday excluded by implementation)', () => {
    it('closes at 6:00 PM and reopens at 8:00 PM ET on Monday (Jan 12, 2026)', () => {
      expectClosesAt('STATIC_ICE_EUROPE_ENERGY', new TZDate(2026, 0, 12, 18, 0, 0, 0, TZ))
      expectOpensAt('STATIC_ICE_EUROPE_ENERGY', new TZDate(2026, 0, 12, 20, 0, 0, 0, TZ))
    })

    it('closes at 6:00 PM and reopens at 8:00 PM ET on Thursday (Jan 15, 2026)', () => {
      expectClosesAt('STATIC_ICE_EUROPE_ENERGY', new TZDate(2026, 0, 15, 18, 0, 0, 0, TZ))
      expectOpensAt('STATIC_ICE_EUROPE_ENERGY', new TZDate(2026, 0, 15, 20, 0, 0, 0, TZ))
    })

    it('is open at 7:00 PM ET on Sunday during the same clock window (Jan 11, 2026)', () => {
      jest.setSystemTime(new TZDate(2026, 0, 11, 19, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_ICE_EUROPE_ENERGY').marketStatus).toEqual(
        MarketStatus.OPEN,
      )
    })
  })

  describe('open', () => {
    it('is open at 10:00 AM ET on a weekday (Jan 12, 2026)', () => {
      jest.setSystemTime(new TZDate(2026, 0, 12, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_ICE_EUROPE_ENERGY').marketStatus).toEqual(
        MarketStatus.OPEN,
      )
    })

    it('is open at 5:00 PM ET on Friday before the weekend close (Jan 9, 2026)', () => {
      jest.setSystemTime(new TZDate(2026, 0, 9, 17, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_ICE_EUROPE_ENERGY').marketStatus).toEqual(
        MarketStatus.OPEN,
      )
    })

    it('is open at 9:00 PM ET on Monday after the pause (Jan 12, 2026)', () => {
      jest.setSystemTime(new TZDate(2026, 0, 12, 21, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_ICE_EUROPE_ENERGY').marketStatus).toEqual(
        MarketStatus.OPEN,
      )
    })
  })
})
