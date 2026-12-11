import { InputParameters } from '@chainlink/external-adapter-framework/validation'
import { AdapterInputError } from '@chainlink/external-adapter-framework/validation/error'
import { config } from '../config'

export const inputParameters = new InputParameters(
  {
    base: {
      aliases: ['from', 'symbol', 'asset', 'coin', 'ticker', 'market'],
      type: 'string',
      description:
        'The stock symbol after any dxfeed override; suffixes such as :USLF24 are passed through unchanged.',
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
  return undefined
}
