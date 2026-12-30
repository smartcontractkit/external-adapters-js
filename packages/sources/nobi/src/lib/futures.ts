import { makeLogger } from '@chainlink/external-adapter-framework/util/logger'
import { tz } from '@date-fns/tz'
import { isValid, parseISO, startOfDay } from 'date-fns'
import { getNumber, getProviderIndicatedTimeUnixMs } from '../transport/common'

export type FuturesResponse = {
  generic_symbol: string // "CL1/USD"
  expiry_date: string // "2027-01-20"
  roll_date: string // "2027-01-20"
  trading_day_of_month: number // 20
  trading_days_in_month: number // 22
  ingress_ts: number
  price: number // 79.36,
  spread: number //0.02,
  price_goldman_roll: number // 79.36,
  price_goldman_continuous_roll: number // 79.36,
  message: string // error message
}

export const COMMODITY_ALL_PREFIX = 'Commodity:ALL:'

const logger = makeLogger('NobiFuturesLibrary')

export const handleFuturesFrames = (
  message: FuturesResponse,
  config: { ROLL_DATE_TIMEZONE: string; ROLL_DATE_TIME_SECONDS: number },
) => {
  if (!message.generic_symbol) {
    logger.warn(`Received invalid generic_symbol in message: ${JSON.stringify(message)}`)
    return []
  }
  const mid_price = getNumber(message.price)
  if (isNaN(mid_price)) {
    logger.warn(`Received invalid mid_price in message: ${JSON.stringify(message)}`)
    return []
  }

  const spread = getNumber(message.spread)
  if (isNaN(spread) || spread < 0) {
    logger.warn(`Received invalid spread in message: ${JSON.stringify(message)}`)
    return []
  }

  // e.g. 2026-11-20
  const expiry_date = dateToSeconds(message.expiry_date, config.ROLL_DATE_TIMEZONE)
  if (isNaN(expiry_date)) {
    logger.warn(`Received invalid expiry_date in message: ${JSON.stringify(message)}`)
    return []
  }

  // e.g. 2026-11-20
  const roll_date = dateToSeconds(
    message.roll_date,
    config.ROLL_DATE_TIMEZONE,
    config.ROLL_DATE_TIME_SECONDS,
  )
  if (isNaN(roll_date)) {
    logger.warn(`Received invalid roll_date in message: ${JSON.stringify(message)}`)
    return []
  }

  const trading_day_of_month = getNumber(message.trading_day_of_month)
  if (
    isNaN(trading_day_of_month) ||
    trading_day_of_month < 0 ||
    trading_day_of_month > (getNumber(message.trading_days_in_month) || 0)
  ) {
    logger.warn(`Received invalid trading_day_of_month in message: ${JSON.stringify(message)}`)
    return []
  }

  const price_goldman_roll = getNumber(message.price_goldman_roll)
  if (isNaN(price_goldman_roll)) {
    logger.warn(`Received invalid price_goldman_roll in message: ${JSON.stringify(message)}`)
    return []
  }

  const price_goldman_continuous_roll = getNumber(message.price_goldman_continuous_roll)
  if (isNaN(price_goldman_continuous_roll)) {
    logger.warn(
      `Received invalid price_goldman_continuous_roll in message: ${JSON.stringify(message)}`,
    )
    return []
  }
  const timestamps = getProviderIndicatedTimeUnixMs(message.ingress_ts)
  if (message.ingress_ts != null && timestamps === null) {
    logger.warn(`Received invalid ingress_ts in message: ${JSON.stringify(message)}`)
    return []
  }

  return [
    {
      params: {
        base: COMMODITY_ALL_PREFIX + message.generic_symbol.toUpperCase(),
        quote: 'USD',
        assetType: 'futures',
        requireVolume: false,
      },
      response: {
        result: null,
        data: {
          mid_price,
          bid_price: mid_price - spread / 2,
          bid_volume: null,
          ask_price: mid_price + spread / 2,
          ask_volume: null,
          last_price: null,
          contract_month: 12, // TODO: Figure out what field to use before merge
          expiry_date,
          roll_date,
          trading_day_of_month,
          price_goldman_roll,
          price_goldman_continuous_roll,
        },
        ...timestamps,
      },
    },
  ]
}

const dateToSeconds = (dateString: string | null | undefined, timezone: string, offset = 0) => {
  const date = parseISO(dateString ?? '', { in: tz(timezone) })
  if (!isValid(date)) {
    return NaN
  }
  return startOfDay(date).getTime() / 1000 + offset
}
