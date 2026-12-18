import { AdapterEndpoint } from '@chainlink/external-adapter-framework/adapter'
import { AdapterRequest } from '@chainlink/external-adapter-framework/util'
import { InputParameters } from '@chainlink/external-adapter-framework/validation'
import {
  AdapterError,
  AdapterInputError,
} from '@chainlink/external-adapter-framework/validation/error'
import { config } from '../config'
import { computeTransport } from '../transport/compute'
import { rejectAllowedMarketStatuses } from './common'

export const inputParameters = new InputParameters(
  {
    feedId: {
      required: true,
      type: 'string',
      description: 'The feed ID to compute over',
    },
    method: {
      required: true,
      type: 'string',
      options: ['trimmed_mean'],
      description: 'The calculation to apply to the window',
    },
    windowSeconds: {
      required: true,
      type: 'number',
      description:
        'The window width in seconds. Must be a window size the Data Engine allows (60 by default)',
    },
    params: {
      required: false,
      description:
        'The method settings. Omitted settings use the Data Engine defaults; limits are enforced by the Data Engine',
      type: {
        trimPct: {
          required: false,
          type: 'number',
          description:
            'trimmed_mean: the percentage of filled prices removed from each end of the window before averaging (Data Engine default 20, limits 0 to 49)',
        },
      },
    },
    endTs: {
      required: false,
      type: 'number',
      description:
        'The window end (Unix seconds, excluded from the window). If not provided, the Data Engine uses the current time',
    },
  },
  [
    {
      feedId: '0x000362205e10b3a147d02792eccee483dca6c7b44ecce7012cb8c6e0b68b3ae9',
      method: 'trimmed_mean',
      windowSeconds: 60,
    },
    {
      feedId: '0x000362205e10b3a147d02792eccee483dca6c7b44ecce7012cb8c6e0b68b3ae9',
      method: 'trimmed_mean',
      windowSeconds: 60,
      params: { trimPct: 20 },
      endTs: 1730000060,
    },
  ],
)

/**
 * The settings each method accepts, by the keys of the `params` input definition. The
 * framework drops undeclared nested keys silently, so they are checked against the raw request.
 */
const PARAMS_KEYS = Object.keys(inputParameters.definition.params.type)

export type ComputeParams = {
  trimPct: number
}

export type BaseEndpointTypes = {
  Parameters: typeof inputParameters.definition
  Response: {
    Result: string
    Data: {
      result: string
      feedId: string
      method: string
      params: ComputeParams
      decimals: number
      windowStartTs: number
      windowEndTs: number
    }
  }
  Settings: typeof config.settings
}

/**
 * Rejects a `params` that is not an object or has a key that is not a declared setting, so a
 * misspelled setting is a 400 rather than silently dropped and replaced by the Data Engine
 * default.
 */
export const validateParams = <T>(request: AdapterRequest<T>): AdapterError | undefined => {
  const raw = (request.body as { data?: Record<string, unknown> })?.data?.params
  if (raw == null) {
    return
  }
  if (typeof raw !== 'object' || Array.isArray(raw)) {
    return new AdapterInputError({
      statusCode: 400,
      message: 'params must be an object',
    })
  }
  const unknown = Object.keys(raw).filter((key) => !PARAMS_KEYS.includes(key))
  if (unknown.length > 0) {
    return new AdapterInputError({
      statusCode: 400,
      message: `params has unknown settings: ${unknown.join(
        ', ',
      )}. Expected one of: ${PARAMS_KEYS.join(', ')}`,
    })
  }
  return
}

export const endpoint = new AdapterEndpoint({
  name: 'compute',
  aliases: [],
  transport: computeTransport,
  inputParameters,
  customInputValidation: (request): AdapterError | undefined =>
    rejectAllowedMarketStatuses('compute')(request) ?? validateParams(request),
})
