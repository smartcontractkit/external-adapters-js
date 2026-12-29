import type { SubscriptionDeltas } from '@chainlink/external-adapter-framework/transports/abstract/streaming'
import { WebSocket } from '@chainlink/external-adapter-framework/transports/websocket'

export const heartbeat = (connection: WebSocket) =>
  connection.send(JSON.stringify({ method: 'ping' }))

export const customSubscriptionMessages = <T>(
  subscriptions: SubscriptionDeltas<T>,
  buildPair: (param: T) => string,
  subscribe: string,
  unsubscribe: string,
) => {
  const messages = []

  const desired = new Set(subscriptions.desired.map(buildPair))
  const stale = new Set(subscriptions.stale.map(buildPair).filter((pair) => !desired.has(pair)))

  if (subscriptions.new.length > 0 && subscriptions.desired.length > 0) {
    messages.push({
      method: subscribe,
      params: { pairs: Array.from(desired) }, // Nobi's subscribe replaces rather than adds
    })
  }

  if (stale.size > 0) {
    messages.push({
      method: unsubscribe,
      params: { pairs: Array.from(stale) },
    })
  }

  return messages
}

// Plain decimal with an optional exponent. Rejects hex, binary, octal, a leading '+',
// thousands separators and surrounding text, all of which Number() would otherwise accept or coerce.
const NUMBER_FORMAT = /^-?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/

export const getNumber = (value: unknown) => {
  let number: number
  if (typeof value === 'number') {
    number = value
  } else if (typeof value === 'string' && NUMBER_FORMAT.test(value.trim())) {
    number = Number(value)
  } else {
    return NaN
  }

  if (isFinite(number) && number >= 0) {
    return number
  }

  return NaN
}

// Returns null for both missing and invalid time
export const getProviderIndicatedTimeUnixMs = (time: unknown) => {
  const ms = getNumber(time)
  if (!isNaN(ms)) {
    const date = new Date(ms)
    if (2000 < date.getUTCFullYear() && date.getUTCFullYear() < 2100) {
      return {
        timestamps: {
          providerIndicatedTimeUnixMs: date.getTime(),
        },
      }
    }
  }

  return null
}
