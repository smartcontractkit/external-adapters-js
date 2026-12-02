import { AdapterRequest } from '@chainlink/external-adapter-framework/util'
import {
  AdapterError,
  AdapterInputError,
} from '@chainlink/external-adapter-framework/validation/error'

/**
 * Shared input parameter definitions used across all data-engine endpoints.
 */
export const commonInputParams = {
  feedId: {
    required: true,
    type: 'string',
    description: 'The feed ID to subscribe to',
  },
  resultPath: {
    required: false,
    type: 'string',
    description: 'The data field to populate the top-level result',
  },
  decimals: {
    required: false,
    type: 'number',
    description: 'Number of decimals to scale the resultPath value to (from native 18)',
  },
  maxAgeInSeconds: {
    required: false,
    type: 'number',
    description:
      'Ignore report if the streams report is older than current time by more than this value in seconds. If not provided, all reports will be processed regardless of age.',
  },
} as const

/**
 * Market status names by report schema, indexed by the numeric `marketStatus` in the report.
 * See https://docs.chain.link/data-streams/reference/report-schema-v11 for the v11 values; on
 * standard-hours v11 feeds `regular` is the open session and 1, 3 and 4 do not occur.
 */
export const V8_MARKET_STATUSES = ['unknown', 'closed', 'open'] as const
export const V11_MARKET_STATUSES = [
  'unknown',
  'pre_market',
  'regular',
  'post_market',
  'overnight',
  'closed',
] as const

// Docs call v11 value 2 "Open" on standard-hours feeds but "Regular hours" on 24/5 and 24/7 feeds;
// the endpoint accepts the name `regular` for both, so spell that out in the parameter description.
export const V11_MARKET_STATUS_NOTE =
  'On standard-hours feeds `regular` is the open session; `pre_market`, `post_market` and `overnight` occur only on 24/5 and 24/7 feeds.'

// Prefix of the error returned for a report whose market status is not allowed
export const MARKET_STATUS_NOT_ALLOWED = 'Market status not allowed'

/**
 * Input parameter for endpoints whose reports carry a `marketStatus` field.
 */
export const marketStatusInputParam = <S extends readonly string[]>(statuses: S, note?: string) =>
  ({
    allowedMarketStatuses: {
      required: false,
      type: 'string',
      array: true,
      options: statuses,
      description: `Only accept reports whose market status is one of these: ${statuses.join(
        ', ',
      )}.${
        note ? ` ${note}` : ''
      } A report with any other market status returns a 503 error starting "${MARKET_STATUS_NOT_ALLOWED}". If not provided, reports are processed regardless of market status. An empty list is rejected.`,
    },
  } as const)

// The framework turns a missing array param into [], so check the raw request body
const rawAllowedMarketStatuses = <T>(request: AdapterRequest<T>): unknown =>
  (request.body as { data?: Record<string, unknown> })?.data?.allowedMarketStatuses

/**
 * customInputValidation for endpoints that accept `allowedMarketStatuses`: an empty list is a
 * configuration error, not "no filter".
 */
export const validateAllowedMarketStatuses = <T>(
  request: AdapterRequest<T>,
): AdapterError | undefined => {
  const raw = rawAllowedMarketStatuses(request)
  if (Array.isArray(raw) && raw.length === 0) {
    return new AdapterInputError({
      statusCode: 400,
      message: 'allowedMarketStatuses must not be empty; omit it to accept every market status',
    })
  }
  return
}

/**
 * customInputValidation for endpoints whose reports have no market status: fail closed, so a
 * feed is never configured with a filter that is silently ignored.
 */
export const rejectAllowedMarketStatuses =
  (endpointName: string) =>
  <T>(request: AdapterRequest<T>): AdapterError | undefined => {
    if (rawAllowedMarketStatuses(request) != null) {
      return new AdapterInputError({
        statusCode: 400,
        message: `allowedMarketStatuses is not supported by the ${endpointName} endpoint, whose reports have no market status`,
      })
    }
    return
  }
