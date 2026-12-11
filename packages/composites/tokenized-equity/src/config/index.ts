import { AdapterConfig } from '@chainlink/external-adapter-framework/config'
import type { StreamMaxAgeSeconds } from '../lib/streams'

export const settingsDefinition = {
  SOURCE_ADAPTER_URL: {
    description:
      'The URL of the ${SOURCE} adapter, DATA_ENGINE_ADAPTER_URL and TRADING_HOURS_ADAPTER_URL are required',
    type: 'string',
    required: true,
    sensitive: false,
    variablePlaceholder: 'SOURCE',
  },
  ETHEREUM_RPC_URL: {
    description: 'RPC URL of a Mainnet ETH node',
    type: 'string',
    default: '',
    sensitive: true,
  },
  ETHEREUM_RPC_CHAIN_ID: {
    description: 'The chain id to connect to',
    type: 'number',
    default: 1,
    sensitive: false,
  },
  BASE_NETWORK_RPC_URL: {
    description: 'RPC URL of a Base node. ${NETWORK} should be "mainnet" or "testnet".',
    type: 'string',
    required: true,
    variablePlaceholder: 'NETWORK',
    sensitive: true,
  },
  BASE_NETWORK_CHAIN_ID: {
    description: 'The chain id to connect to. ${NETWORK} should be "mainnet" or "testnet".',
    type: 'number',
    required: true,
    variablePlaceholder: 'NETWORK',
  },
  ROBINHOOD_NETWORK_RPC_URL: {
    description:
      'JSON RPC URL for robinhood endpoint. ${NETWORK} should be "mainnet" or "testnet".',
    type: 'string',
    required: true,
    variablePlaceholder: 'NETWORK',
    sensitive: true,
  },
  ROBINHOOD_NETWORK_CHAIN_ID: {
    description: 'Chain ID for the Robinhood chain. ${NETWORK} should be "mainnet" or "testnet".',
    type: 'number',
    required: true,
    variablePlaceholder: 'NETWORK',
  },

  BACKGROUND_EXECUTE_MS: {
    description:
      'The amount of time the background execute should sleep before performing the next request',
    type: 'number',
    default: 1_000,
    sensitive: false,
  },

  DS_VALID_MAX_AGE_SECONDS: {
    description:
      'Consumer-side staleness check: reject a selected data-engine report whose age (now - lastSeenTimestampNs) exceeds this many seconds. Shared default for all session streams; unset or 0 disables the check.',
    type: 'number',
    sensitive: false,
  },
  DS_VALID_MAX_AGE_SECONDS_REGULAR: {
    description: 'Per-session override of DS_VALID_MAX_AGE_SECONDS for the regular-hours stream.',
    type: 'number',
    sensitive: false,
  },
  DS_VALID_MAX_AGE_SECONDS_EXTENDED: {
    description:
      'Per-session override of DS_VALID_MAX_AGE_SECONDS for the extended-hours (pre/post-market) stream.',
    type: 'number',
    sensitive: false,
  },
  DS_VALID_MAX_AGE_SECONDS_OVERNIGHT: {
    description: 'Per-session override of DS_VALID_MAX_AGE_SECONDS for the overnight stream.',
    type: 'number',
    sensitive: false,
  },

  ALLOW_MARKET_SESSION_OVERRIDE: {
    description:
      'Allow the marketSessionOverride request parameter (a staging/test hook for the session-start gating check). Requests carrying marketSessionOverride are rejected with 400 unless this is set to true. Default false (disabled).',
    type: 'boolean',
    default: false,
    sensitive: false,
  },

  SESSION_START_GATING_ENABLED: {
    description:
      'Pre-open warm-up check: discard a selected data-engine report whose lastSeenTimestampNs is before the start of the current session (per the tradinghours market-session schedule). Requires the session* request params. Fails closed (503) when the session start cannot be determined. Default false (disabled).',
    type: 'boolean',
    default: false,
    sensitive: false,
  },

  TRADINGHOURS_SESSION_CACHE_TTL_MS: {
    description:
      'TTL of the in-process stale-while-revalidate cache for the tradinghours market-session schedule (shared by 24/5 and 24/7 session-start gating). A stale schedule is served while a background refresh runs; only the first fetch blocks. Default 60000 (60s).',
    type: 'number',
    default: 60_000,
    sensitive: false,
  },

  TRADINGHOURS_SESSION_CACHE_FAILURE_BACKOFF_MS: {
    description:
      'How long a failed foreground fetch of the tradinghours market-session schedule suppresses further fetches (per cache key). During an outage this keeps every gated price request from paying the tradinghours fetch timeout once the cached entry ages out. Default 5000 (5s).',
    type: 'number',
    default: 5_000,
    sensitive: false,
  },

  ISSUER_247_SESSION_START_GATING_ENABLED: {
    description:
      '24/7 session-start gating (issuer-price-247): reject a report whose lastSeenTimestampNs predates the start of the session indicated by the report marketStatus (WEEKEND reports gate against the current closed-span start). Schedule from tradinghours, falling back to the hard-coded per-market schedule. Default false (ships dark).',
    type: 'boolean',
    default: false,
    sensitive: false,
  },
} as const

export const config = new AdapterConfig(settingsDefinition)

type StreamMaxAgeSettings = {
  DS_VALID_MAX_AGE_SECONDS?: number
  DS_VALID_MAX_AGE_SECONDS_REGULAR?: number
  DS_VALID_MAX_AGE_SECONDS_EXTENDED?: number
  DS_VALID_MAX_AGE_SECONDS_OVERNIGHT?: number
}

// 0 or negative means "unset" (check disabled), so operators can explicitly
// neutralize a value inherited from a shared env layer.
const enabled = (v: number | undefined): number | undefined =>
  v !== undefined && v > 0 ? v : undefined

export const resolveStreamMaxAgeSeconds = (settings: StreamMaxAgeSettings): StreamMaxAgeSeconds => {
  const shared = enabled(settings.DS_VALID_MAX_AGE_SECONDS)
  return {
    regular: enabled(settings.DS_VALID_MAX_AGE_SECONDS_REGULAR) ?? shared,
    extended: enabled(settings.DS_VALID_MAX_AGE_SECONDS_EXTENDED) ?? shared,
    overnight: enabled(settings.DS_VALID_MAX_AGE_SECONDS_OVERNIGHT) ?? shared,
  }
}
