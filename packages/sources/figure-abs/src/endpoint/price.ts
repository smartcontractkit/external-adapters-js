import { AdapterEndpoint } from '@chainlink/external-adapter-framework/adapter'
import { InputParameters } from '@chainlink/external-adapter-framework/validation'
import { AdapterInputError } from '@chainlink/external-adapter-framework/validation/error'
import { config } from '../config'
import { priceTransport } from '../transport/price'

export type LegResult =
  | { error: string }
  | ({ dirty: number; timestampMs?: number } & Record<string, unknown>)

export const SOURCES = ['cantor', 'figureAts']

export const inputParameters = new InputParameters(
  {
    enabledSources: {
      type: 'string',
      array: true,
      description: `Sources to take the max over. Known ids: ${SOURCES.join(', ')}. Required`,
      required: true,
    },
    figureMarket: {
      type: 'string',
      description: 'Figure market id, e.g. FABS-YLDS. Required when figureAts is enabled',
    },
    coupon: {
      type: 'number',
      description: 'Annual note rate as a decimal (e.g. 0.065). Used in cantor leg calculation.',
    },
    unitFace: {
      type: 'number',
      default: 1000,
      description: 'Original face per unit in dollars. Used in cantor leg calculation',
    },
  },
  [
    {
      enabledSources: ['cantor'],
      coupon: 0.065,
      unitFace: 1000,
    },
  ],
)

export type BaseEndpointTypes = {
  Parameters: typeof inputParameters.definition
  Response: {
    Result: number
    Data: {
      result: number
      selectedSource: string
      legs: Record<string, LegResult>
    }
  }
  Settings: typeof config.settings
}

export const endpoint = new AdapterEndpoint({
  name: 'price',
  transport: priceTransport,
  inputParameters,
  customInputValidation: (request) => {
    const { coupon, figureMarket, unitFace } = request.requestContext.data
    const enabledSources = request.requestContext.data.enabledSources
    if (enabledSources.length === 0) {
      return new AdapterInputError({
        statusCode: 400,
        message: `enabledSources must list at least one of: ${SOURCES.join(', ')}`,
      })
    }
    const unknown = enabledSources.filter((id) => !SOURCES.includes(id))
    if (unknown.length > 0) {
      return new AdapterInputError({
        statusCode: 400,
        message: `Unknown enabledSources: ${unknown.join(', ')}. Known ids: ${SOURCES.join(', ')}`,
      })
    }
    if (enabledSources.includes('cantor') && (coupon === undefined || unitFace === undefined)) {
      return new AdapterInputError({
        statusCode: 400,
        message: "'coupon' and 'unitFace' are required when cantor is enabled",
      })
    }
    if (enabledSources.includes('figureAts') && !figureMarket) {
      return new AdapterInputError({
        statusCode: 400,
        message: "'figureMarket' is required when figureAts is enabled",
      })
    }
    return
  },
})
