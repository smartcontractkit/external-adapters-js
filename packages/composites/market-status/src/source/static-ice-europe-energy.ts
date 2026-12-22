// ICE Brent crude trading primarily follows UK daylight savings (BST) for its core hours,
// but it temporarily adjusts to conform to US daylight savings time during
// the transition periods in March and October.
// Because the US and UK start/end daylight savings on different dates, the two
// clocks diverge for a few weeks each spring and autumn. The hours below are
// expressed in America/New_York.

import { MarketStatus } from '@chainlink/external-adapter-framework/adapter/market-status'
import { isWeekendNow } from '@chainlink/external-adapter-framework/validation/market-status'
import { TZDate } from '@date-fns/tz'
import { Month, tzDate } from './utils'

// ICE often issues circulars outlining temporary trading hours to align with US markets.
const TZ = 'America/New_York'
const weekend = `518-018:${TZ}` // Friday 18:00 - Sunday 18:00

// A deliberately conservative cutoff: these dates are the 2027 calendar, so the
// schedule actually stops being valid when 2028 begins. The expiry test fails 60
// days before this cutoff (from 2027-10-17), leaving time to refresh.
export const SCHEDULE_VALID_UNTIL = '2027-12-16'

const HOLIDAY_SCHEDULE = [
  // Christmas 2026
  {
    start: tzDate(2026, Month.Dec, 24, 14, 0, TZ),
    end: tzDate(2026, Month.Dec, 27, 18, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // New Year 2026/2027
  {
    start: tzDate(2026, Month.Dec, 31, 15, 0, TZ),
    end: tzDate(2027, Month.Jan, 3, 18, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // Good Friday
  {
    start: tzDate(2027, Month.Mar, 25, 20, 0, TZ),
    end: tzDate(2027, Month.Mar, 26, 18, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // Memorial Day
  {
    start: tzDate(2027, Month.May, 31, 13, 30, TZ),
    end: tzDate(2027, Month.May, 31, 20, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // Juneteenth (observed)
  {
    start: tzDate(2027, Month.Jun, 18, 13, 30, TZ),
    end: tzDate(2027, Month.Jun, 20, 18, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // Independence Day (observed)
  {
    start: tzDate(2027, Month.Jul, 5, 13, 30, TZ),
    end: tzDate(2027, Month.Jul, 5, 20, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // Labor Day
  {
    start: tzDate(2027, Month.Sep, 6, 13, 30, TZ),
    end: tzDate(2027, Month.Sep, 6, 20, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // Thanksgiving Day
  {
    start: tzDate(2027, Month.Nov, 25, 13, 30, TZ),
    end: tzDate(2027, Month.Nov, 25, 20, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // Day after Thanksgiving
  {
    start: tzDate(2027, Month.Nov, 26, 15, 0, TZ),
    end: tzDate(2027, Month.Nov, 27, 18, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // Christmas (observed)
  {
    start: tzDate(2027, Month.Dec, 24, 8, 0, TZ),
    end: tzDate(2027, Month.Dec, 26, 18, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // New Year's Day (observed)
  {
    start: tzDate(2027, Month.Dec, 31, 15, 0, TZ),
    end: tzDate(2028, Month.Jan, 2, 18, 0, TZ),
    status: MarketStatus.CLOSED,
  },
]

// Open 18:00 - 18:00 Sun-Fri, pause from 18:00 - 20:00 on Mon-Thu ET
export const getStatus = () => {
  const now = TZDate.tz(TZ)

  const holiday = HOLIDAY_SCHEDULE.find(
    (s) => now.getTime() >= s.start.getTime() && now.getTime() < s.end.getTime(),
  )
  if (holiday) {
    return {
      marketStatus: holiday.status,
      statusString: MarketStatus[holiday.status],
      providerIndicatedTimeUnixMs: now.getTime(),
    }
  }

  const status =
    isWeekendNow(weekend) || (now.getHours() >= 18 && now.getHours() < 20 && now.getDay() != 0)
      ? MarketStatus.CLOSED
      : MarketStatus.OPEN

  return {
    marketStatus: status,
    statusString: MarketStatus[status],
    providerIndicatedTimeUnixMs: now.getTime(),
  }
}
