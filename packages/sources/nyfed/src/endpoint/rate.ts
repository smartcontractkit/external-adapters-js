import { AdapterEndpoint } from '@chainlink/external-adapter-framework/adapter'
import { SingleNumberResultResponse } from '@chainlink/external-adapter-framework/util'
import { InputParameters } from '@chainlink/external-adapter-framework/validation'
import { config } from '../config'
import { httpTransport } from '../transport/rate'

export const inputParameters = new InputParameters(
  {
    symbol: {
      required: true,
      type: 'string',
      description: 'Symbol of the rate you are looking for',
    },
    resultField: {
      required: false,
      type: 'string',
      default: 'percentRate',
      description: 'Field of the matching refRates entry to return as the result',
    },
  },
  [
    {
      symbol: 'SOFR',
      resultField: 'percentRate',
    },
  ],
)

export type BaseEndpointTypes = {
  Parameters: typeof inputParameters.definition
  Response: SingleNumberResultResponse
  Settings: typeof config.settings
}

export const endpoint = new AdapterEndpoint({
  name: 'rate',
  transport: httpTransport,
  inputParameters,
})
