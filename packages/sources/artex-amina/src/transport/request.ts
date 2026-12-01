import { EndpointContext } from '@chainlink/external-adapter-framework/adapter'
import { calculateHttpRequestKey } from '@chainlink/external-adapter-framework/cache'
import { Requester } from '@chainlink/external-adapter-framework/util/requester'
import {
  AdapterDataProviderError,
  AdapterError,
} from '@chainlink/external-adapter-framework/validation/error'
import { BaseEndpointTypes } from '../endpoint/reserve'
import { TokenManager } from './auth'
import { buildPositionHeaders } from './authentication'

// The sandbox accepts 2000 positions per page; the provider documents no maximum.
export const PAGE_SIZE = 2000

export interface Position {
  isin: string
  quantity: number
}

export interface PositionsReply {
  positions: Position[]
  totalPages: number
  last: boolean
}

const sendPositionsPage = async (
  requester: Requester,
  requestKey: string,
  context: EndpointContext<BaseEndpointTypes>,
  path: string,
  page: number,
  agreementNumber: string,
  accessToken: string,
) =>
  requester.request<PositionsReply>(requestKey, {
    baseURL: context.adapterSettings.API_ENDPOINT,
    url: path,
    method: 'GET',
    params: { page, size: PAGE_SIZE },
    headers: buildPositionHeaders({
      path,
      accessToken,
      agreementNumber,
      settings: context.adapterSettings,
    }),
  })

/** Reads one page; a 401 is replayed once with a renewed token and a new signature. */
export const fetchPositionsPage = async (
  requester: Requester,
  context: EndpointContext<BaseEndpointTypes>,
  transportName: string,
  tokens: TokenManager,
  portfolio: string,
  agreementNumber: string,
  page: number,
): Promise<PositionsReply> => {
  const path = `/api/b2c/v1/securities/portfolios/${portfolio}/positions`
  // The requester coalesces calls with the same key, so concurrent callers share one page request.
  const requestKey = calculateHttpRequestKey<BaseEndpointTypes>({
    context,
    data: { portfolio, page, size: PAGE_SIZE, agreementNumber },
    transportName,
  })

  // Auth failures propagate; only a page 401 is retried.
  const accessToken = await tokens.getAccessToken()

  let response
  try {
    response = await sendPositionsPage(
      requester,
      requestKey,
      context,
      path,
      page,
      agreementNumber,
      accessToken,
    )
  } catch (error) {
    if ((error as AdapterDataProviderError).providerStatusCode !== 401) {
      throw error
    }
    response = await sendPositionsPage(
      requester,
      requestKey,
      context,
      path,
      page,
      agreementNumber,
      await tokens.renew(),
    )
  }

  const reply = response.response?.data
  if (
    !Array.isArray(reply?.positions) ||
    typeof reply?.totalPages !== 'number' ||
    typeof reply?.last !== 'boolean'
  ) {
    throw new AdapterError({
      statusCode: 502,
      message: 'The provider returned an unusable positions reply',
    })
  }

  return reply
}

export const fetchAllPositions = async (
  requester: Requester,
  context: EndpointContext<BaseEndpointTypes>,
  transportName: string,
  tokens: TokenManager,
  portfolio: string,
  agreementNumber: string,
): Promise<Position[]> => {
  const positions: Position[] = []
  let page = 0
  let done = false

  while (!done) {
    const reply = await fetchPositionsPage(
      requester,
      context,
      transportName,
      tokens,
      portfolio,
      agreementNumber,
      page,
    )
    positions.push(...reply.positions)
    done = reply.last || page + 1 >= reply.totalPages
    page += 1
  }

  return positions
}
