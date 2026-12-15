import { AdapterConfig } from '@chainlink/external-adapter-framework/config'

export const config = new AdapterConfig({
  CANTOR_DATA_URL: {
    description: 'URL serving the Cantor price/factor data as a JSON string.',
    type: 'string',
    required: true,
    sensitive: false,
  },
  CANTOR_API_KEY: {
    description: 'API key for CANTOR_DATA_URL, sent as the x-api-key header.',
    type: 'string',
    required: true,
    sensitive: true,
  },
  FIGURE_ATS_BASE_API_URL: {
    description: 'Base URL of the Figure ATS public API.',
    type: 'string',
    default: 'https://api.figuremarkets.com/public',
    sensitive: false,
  },
  BACKGROUND_EXECUTE_MS: {
    description:
      'The amount of time the background execute should sleep before performing the next request.',
    type: 'number',
    default: 10_000,
    sensitive: false,
  },
})
