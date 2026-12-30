import { InputParameters } from '@chainlink/external-adapter-framework/validation'
import { AdapterInputError } from '@chainlink/external-adapter-framework/validation/error'
import { config } from '../config'

export const inputParameters = new InputParameters(
  {
    base: {
      aliases: ['from', 'symbol', 'asset', 'coin', 'ticker', 'market'],
      type: 'string',
      description:
        'The symbol of the stock to query, append `:USLF24` to the end for after hours on ws endpoints',
      required: true,
    },
  },
  [
    {
      base: 'TSLA',
    },
  ],
)

/** WS-only env check; REST can run without it. */
export const validateWsEnvVars = (settings: typeof config.settings) => {
  if (!settings.WS_API_ENDPOINT) {
    return new AdapterInputError({ statusCode: 400, message: 'WS_API_ENDPOINT is not set' })
  }
  if (!settings.API_USERNAME || !settings.API_PASSWORD) {
    return new AdapterInputError({
      statusCode: 400,
      message: 'API_USERNAME and API_PASSWORD are required for the ws transport',
    })
  }
  return undefined
}
