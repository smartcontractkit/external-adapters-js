import { generateAuthHeaders } from '@chainlink/data-streams-sdk'
import {
  HttpTransport,
  HttpTransportConfig,
} from '@chainlink/external-adapter-framework/transports'
import { TypeFromDefinition } from '@chainlink/external-adapter-framework/validation/input-params'
import { BaseEndpointTypes } from '../endpoint/compute'
import { compact } from './utils'

type RequestParams = TypeFromDefinition<BaseEndpointTypes['Parameters']>

export interface ComputeRequestBody {
  feedId: string
  method: string
  windowSeconds: number
  params?: RequestParams['params']
  endTs?: number
}

/**
 * Wire shape of the provider response. `metadata` (samples and gaps) is debug-only and may
 * change with a method's calculation, so it is neither required nor forwarded.
 */
export type ComputeResponseBody = BaseEndpointTypes['Response']['Data'] & {
  metadata?: unknown
}

type HttpTransportTypes = BaseEndpointTypes & {
  Provider: {
    RequestBody: ComputeRequestBody
    ResponseBody: ComputeResponseBody
  }
}

export const computeTransportConfig: HttpTransportConfig<HttpTransportTypes> = {
  prepareRequests: (params, config) => {
    return params.map((param) => {
      const fullUrl = `${config.API_ENDPOINT}/api/v1/compute`
      const body: ComputeRequestBody = {
        feedId: param.feedId,
        method: param.method,
        windowSeconds: param.windowSeconds,
        ...(param.params && { params: compact(param.params) }),
        ...(param.endTs !== undefined && { endTs: param.endTs }),
      }

      return {
        params: [param],
        request: {
          url: fullUrl,
          method: 'POST',
          headers: {
            ...generateAuthHeaders(
              config.API_USERNAME,
              config.API_PASSWORD,
              'POST',
              fullUrl,
              JSON.stringify(body),
            ),
            'Content-Type': 'application/json',
          },
          data: body,
        },
      }
    })
  },

  parseResponse: (params, response) => {
    const data = response.data
    if (!data?.result || data.windowEndTs == null) {
      return params.map((param) => ({
        params: param,
        response: {
          errorMessage: `The data provider returned an incomplete response for feedId ${param.feedId}`,
          statusCode: 502,
        },
      }))
    }

    const { result, feedId, method, params: settings, decimals, windowStartTs, windowEndTs } = data
    return params.map((param) => ({
      params: param,
      response: {
        result,
        data: { result, feedId, method, params: settings, decimals, windowStartTs, windowEndTs },
        timestamps: {
          // The window is [windowStartTs, windowEndTs): the result is as of its end
          providerIndicatedTimeUnixMs: windowEndTs * 1000,
        },
      },
    }))
  },
}

export const computeTransport = new HttpTransport<HttpTransportTypes>(computeTransportConfig)
