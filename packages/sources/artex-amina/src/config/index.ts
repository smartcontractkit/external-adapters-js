import { AdapterConfig } from '@chainlink/external-adapter-framework/config'

export const config = new AdapterConfig(
  {
    API_ENDPOINT: {
      description:
        'The AMINA API origin, without a path. The production and the sandbox environment have separate hosts and credentials',
      type: 'string',
      default: 'https://integration.aminagroup.io',
      sensitive: false,
    },
    AMINA_USER_ID: {
      description: 'The AMINA user ID of the account that reads the portfolios',
      type: 'string',
      required: true,
      sensitive: false,
    },
    AMINA_PASSWORD: {
      description: 'The password of the AMINA user',
      type: 'string',
      required: true,
      sensitive: true,
    },
    AMINA_HMAC_SECRET: {
      description: 'The HMAC secret that signs each positions request',
      type: 'string',
      required: true,
      sensitive: true,
    },
    BACKGROUND_EXECUTE_MS: {
      description:
        'The amount of time the background execute should sleep before performing the next request',
      type: 'number',
      default: 10_000,
      sensitive: false,
    },
  },
  {
    envDefaultOverrides: {
      // A retry repeats the nonce and timestamp, which the provider rejects.
      RETRY: 0,
    },
  },
)
