import { InstrumentPartialUpdate } from './netdania'
import { FullPriceUpdate } from './price'
import { makeLogger } from '@chainlink/external-adapter-framework/util'

const logger = makeLogger('ice: LocalPriceCache')

const isValidPrice = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0

const isValidTimestamp = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0

export class LocalPriceCache {
  private underlying: Map<string, FullPriceUpdate> = new Map()

  coalesceAndGet(update: InstrumentPartialUpdate) {
    const got = this.underlying.get(update.instrument)
    logger.trace(`coalesceAndGet: ${JSON.stringify(got)} against ${JSON.stringify(update)}`)
    if (!got) {
      if (
        !isValidPrice(update.data.bid) ||
        !isValidPrice(update.data.mid) ||
        !isValidPrice(update.data.ask) ||
        !isValidTimestamp(update.data.ts) ||
        !update.data.timezone
      ) {
        throw new Error(
          `Invalid prime image (first update) for ${update.instrument}: ${JSON.stringify(
            update.data,
          )}`,
        )
      }

      const prime = {
        bid: update.data.bid,
        mid: update.data.mid,
        ask: update.data.ask,
        firstTs: update.data.ts, // first timestamp, remains
        ts: update.data.ts, // current timestamp, will be updated
        timezone: update.data.timezone,
        version: 1, // first version
      } as FullPriceUpdate
      this.underlying.set(update.instrument, prime)
      return prime
    } else {
      const incoming = this.filterUndefined(update.data)
      const invalidField = ['bid', 'mid', 'ask'].find(
        (field) => field in incoming && !isValidPrice(incoming[field]),
      )
      const invalidTs = 'ts' in incoming && !isValidTimestamp(incoming.ts)
      const staleTs =
        update.data.ts !== undefined && got.ts !== undefined && update.data.ts < got.ts
      if (invalidField || invalidTs || staleTs) {
        logger.warn(
          `Ignoring invalid/stale update for ${update.instrument}: ${JSON.stringify(
            update.data,
          )} (current ts=${got.ts})`,
        )
        return got
      }

      const coalesced: FullPriceUpdate = {
        ...got,
        ...incoming,
        ...{
          version: got.version + 1,
        },
      }
      this.underlying.set(update.instrument, coalesced)
      logger.trace(`coalesceAndGet: result: ${JSON.stringify(coalesced)}`)
      return coalesced
    }
  }

  drop(instruments: string[]): void {
    for (const instrument of instruments) {
      this.underlying.delete(instrument)
    }
  }

  /**
   * Filters out undefined values from an object, returning a new object with only defined properties.
   *
   * "exactOptionalPropertyTypes": true should void the need for this.
   *
   * @param obj The object to filter.
   * @returns A new object with only defined properties.
   */
  private filterUndefined(obj: Record<string, unknown>): Record<string, unknown> {
    return Object.fromEntries(Object.entries(obj).filter((kv) => kv[1] !== undefined))
  }
}
