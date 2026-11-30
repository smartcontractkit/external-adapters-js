import {
  PoRProviderEndpoint,
  PoRProviderResponse,
} from '@chainlink/external-adapter-framework/adapter/por'
import { InputParameters } from '@chainlink/external-adapter-framework/validation'
import { config } from '../config'
import { httpTransport } from '../transport/positions'

export const inputParameters = new InputParameters(
  {
    portfolio: {
      type: 'string',
      required: true,
      description: 'The AMINA portfolio number that holds the position',
    },
    isin: {
      type: 'string',
      required: true,
      description: 'The ISIN of the position whose quantity the adapter publishes',
    },
    agreementNumber: {
      type: 'string',
      required: true,
      description: 'The agreement number that the provider checks against the positions request',
    },
  },
  [
    {
      portfolio: '900000001',
      isin: 'DE0000000001',
      agreementNumber: '111111-1',
    },
  ],
)

export type BaseEndpointTypes = {
  Parameters: typeof inputParameters.definition
  Response: PoRProviderResponse & {
    Data: {
      result: number
      ripcord: boolean
      ripcordAsInt: number
      aum: number
      navPerShare: number
      navDate: number
    }
  }
  Settings: typeof config.settings
}

export const endpoint = new PoRProviderEndpoint({
  name: 'positions',
  aliases: [],
  transport: httpTransport,
  inputParameters,
})
