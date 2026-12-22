import { MarketStatus } from '@chainlink/external-adapter-framework/adapter'
import { TZDate } from '@date-fns/tz'
import { getStatusFromStaticSchedule } from '../../src/source/static'
import { expectClosesAt, expectOpensAt } from './utils'

describe('getStatusFromStaticSchedule (STATIC_NYMEX)', () => {
  const TZ = 'US/Central'

  beforeEach(() => {
    jest.useFakeTimers()
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  describe('holidays', () => {
    it('Christmas: closes at 12:45PM Dec 24, reopens at 5PM Dec 27, 2026', () => {
      expectClosesAt('STATIC_NYMEX', new TZDate(2026, 11, 24, 12, 45, 0, 0, TZ))
      expectOpensAt('STATIC_NYMEX', new TZDate(2026, 11, 27, 17, 0, 0, 0, TZ))
    })

    it('New Year: closes at 4PM Dec 31 2026, reopens at 5PM Jan 3, 2027', () => {
      expectClosesAt('STATIC_NYMEX', new TZDate(2026, 11, 31, 16, 0, 0, 0, TZ))
      expectOpensAt('STATIC_NYMEX', new TZDate(2027, 0, 3, 17, 0, 0, 0, TZ))
    })

    it('Martin Luther King Jr. Day early halt: closes at 1:30PM CT, reopens at 5PM CT (Jan 18, 2027)', () => {
      expectClosesAt('STATIC_NYMEX', new TZDate(2027, 0, 18, 13, 30, 0, 0, TZ))
      expectOpensAt('STATIC_NYMEX', new TZDate(2027, 0, 18, 17, 0, 0, 0, TZ))
    })

    it("Presidents' Day early halt: closes at 1:30PM CT, reopens at 5PM CT (Feb 15, 2027)", () => {
      expectClosesAt('STATIC_NYMEX', new TZDate(2027, 1, 15, 13, 30, 0, 0, TZ))
      expectOpensAt('STATIC_NYMEX', new TZDate(2027, 1, 15, 17, 0, 0, 0, TZ))
    })

    it('Good Friday: closes at 4PM Mar 25, reopens at 5PM Mar 28, 2027', () => {
      expectClosesAt('STATIC_NYMEX', new TZDate(2027, 2, 25, 16, 0, 0, 0, TZ))
      expectOpensAt('STATIC_NYMEX', new TZDate(2027, 2, 28, 17, 0, 0, 0, TZ))
    })

    it('Memorial Day early halt: closes at 1:30PM CT, reopens at 5PM CT (May 31, 2027)', () => {
      expectClosesAt('STATIC_NYMEX', new TZDate(2027, 4, 31, 13, 30, 0, 0, TZ))
      expectOpensAt('STATIC_NYMEX', new TZDate(2027, 4, 31, 17, 0, 0, 0, TZ))
    })

    it('Juneteenth: closes at 12PM Jun 18, reopens at 5PM Jun 20, 2027', () => {
      expectClosesAt('STATIC_NYMEX', new TZDate(2027, 5, 18, 12, 0, 0, 0, TZ))
      expectOpensAt('STATIC_NYMEX', new TZDate(2027, 5, 20, 17, 0, 0, 0, TZ))
    })

    it('Independence Day (observed) early halt: closes at 1:30PM CT, reopens at 5PM CT (Jul 5, 2027)', () => {
      expectClosesAt('STATIC_NYMEX', new TZDate(2027, 6, 5, 13, 30, 0, 0, TZ))
      expectOpensAt('STATIC_NYMEX', new TZDate(2027, 6, 5, 17, 0, 0, 0, TZ))
    })

    it('Labor Day early halt: closes at 1:30PM CT, reopens at 5PM CT (Sep 6, 2027)', () => {
      expectClosesAt('STATIC_NYMEX', new TZDate(2027, 8, 6, 13, 30, 0, 0, TZ))
      expectOpensAt('STATIC_NYMEX', new TZDate(2027, 8, 6, 17, 0, 0, 0, TZ))
    })

    it('Thanksgiving early halt: closes at 1:30PM CT, reopens at 5PM CT (Nov 25, 2027)', () => {
      expectClosesAt('STATIC_NYMEX', new TZDate(2027, 10, 25, 13, 30, 0, 0, TZ))
      expectOpensAt('STATIC_NYMEX', new TZDate(2027, 10, 25, 17, 0, 0, 0, TZ))
    })

    it('Day after Thanksgiving: closes at 1:45PM Nov 26, reopens at 5PM Nov 28, 2027', () => {
      expectClosesAt('STATIC_NYMEX', new TZDate(2027, 10, 26, 13, 45, 0, 0, TZ))
      expectOpensAt('STATIC_NYMEX', new TZDate(2027, 10, 28, 17, 0, 0, 0, TZ))
    })

    it('Christmas (observed): closes at 4PM Dec 23, reopens at 5PM Dec 26, 2027', () => {
      expectClosesAt('STATIC_NYMEX', new TZDate(2027, 11, 23, 16, 0, 0, 0, TZ))
      expectOpensAt('STATIC_NYMEX', new TZDate(2027, 11, 26, 17, 0, 0, 0, TZ))
    })
  })

  describe('weekend (Friday 4PM - Sunday 5PM CT)', () => {
    it('closes at Friday 4PM CT (Jan 16, 2026)', () => {
      expectClosesAt('STATIC_NYMEX', new TZDate(2026, 0, 16, 16, 0, 0, 0, TZ))
    })

    it('reopens at Sunday 5PM CT (Jan 18, 2026)', () => {
      expectOpensAt('STATIC_NYMEX', new TZDate(2026, 0, 18, 17, 0, 0, 0, TZ))
    })
  })

  describe('daily maintenance (4PM - 5PM CT)', () => {
    it('closes at 4PM and reopens at 5PM CT on a weekday (Jan 12, 2026)', () => {
      expectClosesAt('STATIC_NYMEX', new TZDate(2026, 0, 12, 16, 0, 0, 0, TZ))
      expectOpensAt('STATIC_NYMEX', new TZDate(2026, 0, 12, 17, 0, 0, 0, TZ))
    })
  })

  describe('open', () => {
    it('is open at 10AM CT on a weekday (Jan 12, 2026)', () => {
      jest.setSystemTime(new TZDate(2026, 0, 12, 10, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_NYMEX').marketStatus).toEqual(MarketStatus.OPEN)
    })

    it('is open at 2PM CT on a weekday (Jan 12, 2026)', () => {
      jest.setSystemTime(new TZDate(2026, 0, 12, 14, 0, 0, 0, TZ).getTime())
      expect(getStatusFromStaticSchedule('STATIC_NYMEX').marketStatus).toEqual(MarketStatus.OPEN)
    })
  })
})
