import { TwentyfourFiveMarketStatus } from '@chainlink/external-adapter-framework/adapter'
import { isWeekendNow } from '@chainlink/external-adapter-framework/validation/market-status'
import { TZDate } from '@date-fns/tz'
import { HALF_HOUR, HOUR, Month, tzDate } from './utils'

const TZ = 'America/New_York'

// A deliberately conservative cutoff: these dates are the 2027 calendar, so the
// schedule actually stops being valid when 2028 begins. The expiry test fails 60
// days before this cutoff (from 2027-10-17), leaving time to refresh.
export const SCHEDULE_VALID_UNTIL = '2027-12-16'

const HOLIDAY_SCHEDULE = [
  // Christmas Eve 2026 - early close (1PM ET)
  {
    start: tzDate(2026, Month.Dec, 24, 13, 0, TZ),
    end: tzDate(2026, Month.Dec, 24, 17, 0, TZ),
    status: TwentyfourFiveMarketStatus.POST_MARKET,
  },
  {
    start: tzDate(2026, Month.Dec, 24, 17, 0, TZ),
    end: tzDate(2026, Month.Dec, 25, 20, 0, TZ),
    status: TwentyfourFiveMarketStatus.WEEKEND,
  },
  // New Year's Day - full day (Thursday Dec 31 evening session cancelled)
  {
    start: tzDate(2026, Month.Dec, 31, 20, 0, TZ),
    end: tzDate(2027, Month.Jan, 1, 20, 0, TZ),
    status: TwentyfourFiveMarketStatus.WEEKEND,
  },
  // Martin Luther King Jr. Day
  {
    start: tzDate(2027, Month.Jan, 17, 20, 0, TZ),
    end: tzDate(2027, Month.Jan, 18, 20, 0, TZ),
    status: TwentyfourFiveMarketStatus.WEEKEND,
  },
  // Presidents' Day
  {
    start: tzDate(2027, Month.Feb, 14, 20, 0, TZ),
    end: tzDate(2027, Month.Feb, 15, 20, 0, TZ),
    status: TwentyfourFiveMarketStatus.WEEKEND,
  },
  // Good Friday
  {
    start: tzDate(2027, Month.Mar, 25, 20, 0, TZ),
    end: tzDate(2027, Month.Mar, 26, 20, 0, TZ),
    status: TwentyfourFiveMarketStatus.WEEKEND,
  },
  // Memorial Day
  {
    start: tzDate(2027, Month.May, 30, 20, 0, TZ),
    end: tzDate(2027, Month.May, 31, 20, 0, TZ),
    status: TwentyfourFiveMarketStatus.WEEKEND,
  },
  // Juneteenth
  {
    start: tzDate(2027, Month.Jun, 17, 20, 0, TZ),
    end: tzDate(2027, Month.Jun, 18, 20, 0, TZ),
    status: TwentyfourFiveMarketStatus.WEEKEND,
  },
  // Independence Day (observed)
  {
    start: tzDate(2027, Month.Jul, 4, 20, 0, TZ),
    end: tzDate(2027, Month.Jul, 5, 20, 0, TZ),
    status: TwentyfourFiveMarketStatus.WEEKEND,
  },
  // Labor Day
  {
    start: tzDate(2027, Month.Sep, 5, 20, 0, TZ),
    end: tzDate(2027, Month.Sep, 6, 20, 0, TZ),
    status: TwentyfourFiveMarketStatus.WEEKEND,
  },
  // Thanksgiving Day
  {
    start: tzDate(2027, Month.Nov, 24, 20, 0, TZ),
    end: tzDate(2027, Month.Nov, 25, 20, 0, TZ),
    status: TwentyfourFiveMarketStatus.WEEKEND,
  },
  // Day after Thanksgiving - early close (1PM ET)
  {
    start: tzDate(2027, Month.Nov, 26, 13, 0, TZ),
    end: tzDate(2027, Month.Nov, 26, 17, 0, TZ),
    status: TwentyfourFiveMarketStatus.POST_MARKET,
  },
  {
    start: tzDate(2027, Month.Nov, 26, 17, 0, TZ),
    end: tzDate(2027, Month.Nov, 26, 20, 0, TZ),
    status: TwentyfourFiveMarketStatus.WEEKEND,
  },
  // Christmas (observed) - full day
  {
    start: tzDate(2027, Month.Dec, 23, 20, 0, TZ),
    end: tzDate(2027, Month.Dec, 24, 20, 0, TZ),
    status: TwentyfourFiveMarketStatus.WEEKEND,
  },
]

export const getStatus = (weekend?: string) => {
  const now = TZDate.tz(TZ)

  const holiday = HOLIDAY_SCHEDULE.find(
    (s) => now.getTime() >= s.start.getTime() && now.getTime() < s.end.getTime(),
  )
  if (holiday) {
    return {
      marketStatus: holiday.status,
      statusString: TwentyfourFiveMarketStatus[holiday.status],
      providerIndicatedTimeUnixMs: now.getTime(),
    }
  }

  let status = TwentyfourFiveMarketStatus.OVERNIGHT
  const minutes = now.getHours() * HOUR + now.getMinutes()
  if (isWeekendNow(weekend)) {
    status = TwentyfourFiveMarketStatus.WEEKEND
  } else if (minutes >= 4 * HOUR && minutes < 9 * HOUR + HALF_HOUR) {
    status = TwentyfourFiveMarketStatus.PRE_MARKET
  } else if (minutes >= 9 * HOUR + HALF_HOUR && minutes < 16 * HOUR) {
    status = TwentyfourFiveMarketStatus.REGULAR
  } else if (minutes >= 16 * HOUR && minutes < 20 * HOUR) {
    status = TwentyfourFiveMarketStatus.POST_MARKET
  }

  return {
    marketStatus: status,
    statusString: TwentyfourFiveMarketStatus[status],
    providerIndicatedTimeUnixMs: now.getTime(),
  }
}
