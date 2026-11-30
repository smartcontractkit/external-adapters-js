import { AdapterConfig } from '@chainlink/external-adapter-framework/config'

export const config = new AdapterConfig(
  {
    API_ENDPOINT: {
      description: 'The origin of the AMINA Public API, without a path',
      type: 'string',
      default: 'https://integration.aminagroup.io',
      sensitive: false,
    },
    AMINA_USER_ID: {
      description: 'The AMINA user ID that the positions request is signed with',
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
  },
  {
    // The provider rejects a nonce that it has already seen, and a retry sends the same signed request again.
    envDefaultOverrides: { RETRY: 0 },
  },
)
