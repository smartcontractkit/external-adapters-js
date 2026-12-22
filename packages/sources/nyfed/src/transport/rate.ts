import { HttpTransport } from '@chainlink/external-adapter-framework/transports'
import { BaseEndpointTypes } from '../endpoint/rate'

export interface ResponseSchema {
  refRates: {
    effectiveDate: string
    type: string
    percentRate?: number
    [field: string]: string | number | undefined
  }[]
}

export type HttpTransportTypes = BaseEndpointTypes & {
  Provider: {
    RequestBody: never
    ResponseBody: ResponseSchema
  }
}
export const httpTransport = new HttpTransport<HttpTransportTypes>({
  prepareRequests: (params, config) => {
    return params.map((param) => {
      return {
        params: [param],
        request: {
          baseURL: config.API_ENDPOINT,
        },
      }
    })
  },
  parseResponse: (params, response) => {
    if (!response.data) {
      return params.map((param) => {
        return {
          params: param,
          response: {
            errorMessage: `The data provider didn't return any value`,
            statusCode: 502,
          },
        }
      })
    }

    return params.map((param) => {
      const rateResponseObj = response.data.refRates?.find(
        (d) => d.type.toUpperCase() == param.symbol.toUpperCase(),
      )
      const value = rateResponseObj?.[param.resultField]
      if (value == undefined || value === '' || isNaN(Number(value))) {
        return {
          params: param,
          response: {
            errorMessage: `The data provider didn't return a numeric value for ${param.symbol} field ${param.resultField}`,
            statusCode: 502,
          },
        }
      } else {
        const result = Number(value)
        return {
          params: param,
          response: {
            result,
            data: {
              result,
            },
            timestamps: {
              providerIndicatedTimeUnixMs: rateResponseObj?.effectiveDate
                ? new Date(rateResponseObj.effectiveDate).getTime()
                : undefined,
            },
          },
        }
      }
    })
  },
})
