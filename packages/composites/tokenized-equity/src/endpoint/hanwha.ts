import { AdapterEndpoint } from '@chainlink/external-adapter-framework/adapter'
import { InputParameters } from '@chainlink/external-adapter-framework/validation'
import { config } from '../config'
import { issuers } from '../issuers'
import { hanwhaTransport } from '../transport/hanwhaTransport'
import type { output } from './common'
import { inputDefinition, inputExample, smoothedPriceInputValidation } from './common'

export const inputParameters = new InputParameters(
  {
    ...inputDefinition.definition,
    network: {
      type: 'string',
      description:
        'Identifier to determine which RPC URL to use. Corresponds to BASE_${NETWORK}_RPC_URL environment variable.',
      default: 'mainnet',
    },
    // Repeat asset parameter from the share definition to override the description.
    asset: {
      required: true,
      type: 'string',
      description: 'Token address of the asset on the Base chain',
    },
  },
  [
    {
      network: 'mainnet',
      ...inputExample,
    },
  ],
)

export type BaseEndpointTypes = {
  Parameters: typeof inputParameters.definition
  Response: {
    Result: string
    Data: output & {
      tokenContract: {
        multiplier: string
        paused: boolean
      }
    }
  }
  Settings: typeof config.settings
}

export const endpoint = new AdapterEndpoint({
  name: 'hanwha',
  aliases: [],
  transport: hanwhaTransport,
  inputParameters,
  customInputValidation: smoothedPriceInputValidation(issuers.hanwha),
})
