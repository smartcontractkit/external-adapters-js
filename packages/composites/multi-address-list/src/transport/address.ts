import { EndpointContext } from '@chainlink/external-adapter-framework/adapter'
import { ResponseCache } from '@chainlink/external-adapter-framework/cache/response'
import { TransportDependencies } from '@chainlink/external-adapter-framework/transports'
import { SubscriptionTransport } from '@chainlink/external-adapter-framework/transports/abstract/subscription'
import { makeLogger, sleep } from '@chainlink/external-adapter-framework/util'
import { Requester } from '@chainlink/external-adapter-framework/util/requester'
import schedule from 'node-schedule'
import { AddressListTransportTypes, getAggregatedAddressList, RequestParams } from './common'

const logger = makeLogger('AddressListTransport')

export class AddressListTransport extends SubscriptionTransport<AddressListTransportTypes> {
  name!: string
  responseCache!: ResponseCache<AddressListTransportTypes>
  requester!: Requester
  settings!: AddressListTransportTypes['Settings']
  activeParams: RequestParams[] = []
  private inflight = new Set<string>()
  private retryTimers = new Map<string, NodeJS.Timeout>()
  private retryCounts = new Map<string, number>()

  async initialize(
    dependencies: TransportDependencies<AddressListTransportTypes>,
    adapterSettings: AddressListTransportTypes['Settings'],
    endpointName: string,
    transportName: string,
  ): Promise<void> {
    await super.initialize(dependencies, adapterSettings, endpointName, transportName)
    this.requester = dependencies.requester
    this.settings = adapterSettings
    this.runScheduler()
  }

  private paramsKey(params: RequestParams): string {
    return JSON.stringify(params)
  }

  private clearRetry(key: string) {
    const timer = this.retryTimers.get(key)
    if (timer) {
      clearTimeout(timer)
      this.retryTimers.delete(key)
    }
    this.retryCounts.delete(key)
  }

  private pruneInactiveParams(activeKeys: Set<string>) {
    for (const key of [...this.retryTimers.keys()]) {
      if (!activeKeys.has(key)) {
        this.clearRetry(key)
      }
    }
    for (const key of [...this.retryCounts.keys()]) {
      if (!activeKeys.has(key)) {
        this.retryCounts.delete(key)
      }
    }
  }

  // backgroundHandler catches up missing cache entries immediately (for example on
  // startup after the scheduled minute or when a new subscription arrives after the
  // daily run) instead of waiting for the next daily scheduler tick.
  async backgroundHandler(
    context: EndpointContext<AddressListTransportTypes>,
    entries: RequestParams[],
  ) {
    this.activeParams = entries
    const activeKeys = new Set(entries.map((p) => this.paramsKey(p)))
    this.pruneInactiveParams(activeKeys)

    const toFetch: RequestParams[] = []
    for (const param of entries) {
      const key = this.paramsKey(param)
      if (this.retryTimers.has(key) || this.inflight.has(key)) {
        continue
      }
      let cached: unknown
      try {
        const cacheKey = this.responseCache.getCacheKey(this.name, param)
        cached = await this.responseCache.get(cacheKey)
      } catch (e) {
        logger.warn(`Failed to read cache for ${key}; refreshing: ${String(e)}`)
      }
      if (!cached) {
        toFetch.push(param)
      }
    }

    if (toFetch.length > 0) {
      await Promise.all(toFetch.map((param) => this.execute(param)))
    }
    await sleep(context.adapterSettings.BACKGROUND_EXECUTE_MS)
  }

  // Runs 'execute' function every day at a specific time
  runScheduler() {
    const rule = new schedule.RecurrenceRule()
    rule.hour = this.settings.SCHEDULER_HOUR
    rule.minute = this.settings.SCHEDULER_MINUTES
    rule.tz = this.settings.SCHEDULER_TIMEZONE

    schedule.scheduleJob(rule, () => {
      logger.info(
        `Scheduled execution started at ${new Date().toISOString()}. Params: ${JSON.stringify(
          this.activeParams,
        )}`,
      )
      for (const param of this.activeParams) {
        void this.execute(param).catch((e) => logger.error(e))
      }
    })
  }

  private scheduleRetry(params: RequestParams, retryCount: number) {
    const key = this.paramsKey(params)
    if (this.retryTimers.has(key)) {
      return
    }
    const timer = setTimeout(() => {
      this.retryTimers.delete(key)
      if (
        this.activeParams.length > 0 &&
        !this.activeParams.some((p) => this.paramsKey(p) === key)
      ) {
        logger.debug(`Skipping retry for unsubscribed params: ${key}`)
        return
      }
      void this.execute(params, retryCount).catch((e) => logger.error(e))
    }, this.settings.RETRY_INTERVAL_MS)
    timer.unref?.()
    this.retryTimers.set(key, timer)
  }

  async execute(params: RequestParams, retryCount = 0) {
    const key = this.paramsKey(params)
    if (retryCount === 0 && this.inflight.has(key)) {
      return
    }
    if (retryCount >= this.settings.MAX_RETRIES) {
      logger.error(`Max retry count reached for params: ${JSON.stringify(params)}`)
      this.retryCounts.delete(key)
      const response = {
        statusCode: 502,
        errorMessage: `Failed to fetch address list after ${this.settings.MAX_RETRIES} attempts`,
        timestamps: {
          providerDataRequestedUnixMs: 0,
          providerDataReceivedUnixMs: 0,
          providerIndicatedTimeUnixMs: undefined,
        },
      }
      await this.responseCache.write(this.name, [{ params, response }])
      return
    }

    this.inflight.add(key)
    try {
      const response = await getAggregatedAddressList(params, this.requester, this.settings)
      this.clearRetry(key)
      await this.responseCache.write(this.name, [
        {
          params,
          response,
        },
      ])
    } catch (e) {
      logger.error(e)
      const nextRetryCount = retryCount + 1
      if (nextRetryCount >= this.settings.MAX_RETRIES) {
        logger.error(`Max retry count reached for params: ${JSON.stringify(params)}`)
        this.retryCounts.delete(key)
        const response = {
          statusCode: 502,
          errorMessage: `Failed to fetch address list after ${this.settings.MAX_RETRIES} attempts: ${
            e instanceof Error ? e.message : String(e)
          }`,
          timestamps: {
            providerDataRequestedUnixMs: 0,
            providerDataReceivedUnixMs: 0,
            providerIndicatedTimeUnixMs: undefined,
          },
        }
        await this.responseCache.write(this.name, [{ params, response }])
      } else {
        this.retryCounts.set(key, nextRetryCount)
        this.scheduleRetry(params, nextRetryCount)
      }
    } finally {
      this.inflight.delete(key)
    }
  }

  getSubscriptionTtlFromConfig(adapterSettings: AddressListTransportTypes['Settings']): number {
    return adapterSettings.WARMUP_SUBSCRIPTION_TTL
  }
}

export const addressListTransport = new AddressListTransport()
