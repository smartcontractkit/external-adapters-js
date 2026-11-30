import {
  PoRProviderEndpoint,
  PoRProviderResponse,
} from '@chainlink/external-adapter-framework/adapter/por'
import { InputParameters } from '@chainlink/external-adapter-framework/validation'
import { config } from '../config'
import { reserveTransport } from '../transport/reserve'

// The source is read once for every request and the ISIN to publish is an
// operator setting, so the endpoint takes no input parameters.
export const inputParameters = new InputParameters({})

// The report record carries the v9 fields in `data` next to the framework's
// `result` and `ripcord`. AMINA has no pause, nav or date field, so `ripcord`
// stays false with `ripcordAsInt` 0 and `navPerShare`/`navDate` stay 0, while
// `aum` carries the matched share count.
export type BaseEndpointTypes = {
  Parameters: typeof inputParameters.definition
  Response: PoRProviderResponse & {
    Data: PoRProviderResponse['Data'] & {
      aum: number
      navPerShare: number
      navDate: number
      ripcordAsInt: number
    }
  }
  Settings: typeof config.settings
}

export const endpoint = new PoRProviderEndpoint({
  name: 'reserve',
  aliases: [],
  transport: reserveTransport,
  inputParameters,
})
