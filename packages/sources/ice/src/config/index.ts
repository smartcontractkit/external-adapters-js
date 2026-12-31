import { AdapterConfig } from '@chainlink/external-adapter-framework/config'

export const config = new AdapterConfig(
  {
    USER_GROUP: {
      description: 'User group for ICE',
      type: 'string',
      default: 'chain.link',
      sensitive: false,
    },
    NETDANIA_PASSWORD: {
      description: 'Password for ICE',
      type: 'string',
      required: true,
      sensitive: true,
    },
    API_ENDPOINT: {
      description: 'streaming server endpoint for ICE',
      type: 'string',
      required: true,
      sensitive: false,
    },
    API_ENDPOINT_FAILOVER_1: {
      description: 'failover endpoint for ICE',
      type: 'string',
      default: '',
      required: false,
      sensitive: false,
    },
    API_ENDPOINT_FAILOVER_2: {
      description: 'failover endpoint for ICE',
      type: 'string',
      default: '',
      required: false,
      sensitive: false,
    },
    API_ENDPOINT_FAILOVER_3: {
      description: 'failover endpoint for ICE',
      type: 'string',
      default: '',
      required: false,
      sensitive: false,
    },
    POLLING_INTERVAL: {
      description: 'Polling interval for ICE',
      type: 'number',
      default: 2000,
      sensitive: false,
    },
    CONNECTING_TIMEOUT_MS: {
      description: 'Connecting timeout in milliseconds for ICE',
      type: 'number',
      default: 4000,
      sensitive: false,
    },
  },
  {
    // LVP (Last Value Persistence): Increase CACHE_MAX_AGE to exceed NetDania heartbeat interval (~180s)
    // This ensures cached prices persist during off-market hours while the connection remains healthy
    envDefaultOverrides: {
      CACHE_MAX_AGE: 300_000, // 5 minutes
      // Keep subscriptions alive at least as long as cached prices so stale cache
      // entries are not dropped before the provider heartbeat can refresh them.
      WS_SUBSCRIPTION_TTL: 360_000, // 6 minutes
    },
  },
)
