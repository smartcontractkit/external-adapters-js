import {
  PoRProviderEndpoint,
  PoRProviderResponse,
} from '@chainlink/external-adapter-framework/adapter/por'
import { InputParameters } from '@chainlink/external-adapter-framework/validation'
import { config } from '../config'
import { httpTransport } from '../transport/reserve'

export const inputParameters = new InputParameters(
  {
    portfolio: {
      type: 'string',
      required: true,
      description: 'The number of the portfolio whose positions are read',
    },
    isin: {
      type: 'string',
      required: true,
      description: 'The ISIN of the single position to report',
    },
    agreementNumber: {
      type: 'string',
      required: true,
      description: 'The AMINA context agreement number that the positions request signs',
    },
  },
  [
    {
      portfolio: '900000001',
      isin: 'DE0000000001',
      agreementNumber: '654321-7',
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
  name: 'reserve',
  aliases: [],
  transport: httpTransport,
  inputParameters,
  // The provider publishes uppercase ISINs, and the framework cache key
  // lowercases string inputs. Canonicalize the ISIN before that key is built,
  // so two spellings of the same ISIN share one cache entry and one filter.
  requestTransforms: [
    (request) => {
      request.requestContext.data.isin = request.requestContext.data.isin.trim().toUpperCase()
    },
  ],
})
