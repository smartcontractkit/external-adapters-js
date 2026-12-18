import type { MarketStatusResult } from '../transport/base-market-status'
import {
  getStatus as staticHkexStatus,
  SCHEDULE_VALID_UNTIL as staticHkexValidUntil,
} from './static-hkex'
import {
  getStatus as staticIceEuropeEnergy,
  SCHEDULE_VALID_UNTIL as staticIceEuropeEnergyValidUntil,
} from './static-ice-europe-energy'
import {
  getStatus as staticJpxStatus,
  SCHEDULE_VALID_UNTIL as staticJpxValidUntil,
} from './static-jpx'
import {
  getStatus as staticKrxStatus,
  SCHEDULE_VALID_UNTIL as staticKrxValidUntil,
} from './static-krx'
import {
  getStatus as staticNymexStatus,
  SCHEDULE_VALID_UNTIL as staticNymexValidUntil,
} from './static-nymex'
import {
  getStatus as staticNyse245Status,
  SCHEDULE_VALID_UNTIL as staticNyse245ValidUntil,
} from './static-nyse-245'
import {
  getStatus as staticSseStatus,
  SCHEDULE_VALID_UNTIL as staticSseValidUntil,
} from './static-sse'
import {
  getStatus as staticTpexStatus,
  SCHEDULE_VALID_UNTIL as staticTpexValidUntil,
} from './static-tpex'

const mapping = {
  STATIC_NYSE_245: staticNyse245Status,
  STATIC_NYMEX: staticNymexStatus,
  STATIC_JPX: staticJpxStatus,
  STATIC_SSE: staticSseStatus,
  STATIC_SZSE: staticSseStatus,
  STATIC_TPEX: staticTpexStatus,
  STATIC_TWSE: staticTpexStatus,
  STATIC_KRX: staticKrxStatus,
  STATIC_HKEX: staticHkexStatus,
  STATIC_ICE_EUROPE_ENERGY: staticIceEuropeEnergy,
}

export type StaticSourceName = keyof typeof mapping

// The date by which each static schedule must be refreshed. Typed as a complete
// record, so adding a source to `mapping` without a cutoff is a compile error.
// test/unit/static-schedule-expiry.test.ts fails once the clock passes a cutoff.
export const scheduleValidUntil: Record<StaticSourceName, string> = {
  STATIC_NYSE_245: staticNyse245ValidUntil,
  STATIC_NYMEX: staticNymexValidUntil,
  STATIC_JPX: staticJpxValidUntil,
  STATIC_SSE: staticSseValidUntil,
  STATIC_SZSE: staticSseValidUntil,
  STATIC_TPEX: staticTpexValidUntil,
  STATIC_TWSE: staticTpexValidUntil,
  STATIC_KRX: staticKrxValidUntil,
  STATIC_HKEX: staticHkexValidUntil,
  STATIC_ICE_EUROPE_ENERGY: staticIceEuropeEnergyValidUntil,
}

export const isStaticSource = (name: string): name is StaticSourceName => name in mapping

export const getStatusFromStaticSchedule = (
  source: StaticSourceName,
  weekend?: string,
): MarketStatusResult => ({
  ...mapping[source](weekend),
  source,
})
