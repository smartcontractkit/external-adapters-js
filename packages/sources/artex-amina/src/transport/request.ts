import { EndpointContext } from '@chainlink/external-adapter-framework/adapter'
import { calculateHttpRequestKey } from '@chainlink/external-adapter-framework/cache'
import { Requester } from '@chainlink/external-adapter-framework/util/requester'
import { AdapterError } from '@chainlink/external-adapter-framework/validation/error'
import { BaseEndpointTypes } from '../endpoint/positions'
import { TokenManager } from './auth'
import { buildPositionHeaders } from './authentication'
import { toProviderError } from './utils'

export type Position = {
  isin: string
  quantity: number
}

export type PositionsReply = {
  positions: Position[]
  totalPages: number
  last: boolean
}

// The page size that the provider accepts for the positions of one portfolio.
export const PAGE_SIZE = 2000

const PROVIDER_REJECTED = 'The provider rejected the positions request'
const UNUSABLE_REPLY = 'The provider returned an unusable positions reply'

const requestPositionsPage = async (
  requester: Requester,
  context: EndpointContext<BaseEndpointTypes>,
  requestKey: string,
  accessToken: string,
  portfolio: string,
  agreementNumber: string,
  page: number,
): Promise<PositionsReply> => {
  const path = `/api/b2c/v1/securities/portfolios/${portfolio}/positions`
  const response = await requester.request<PositionsReply>(requestKey, {
    baseURL: context.adapterSettings.API_ENDPOINT,
    url: path,
    params: { page, size: PAGE_SIZE },
    headers: buildPositionHeaders({
      path,
      accessToken,
      agreementNumber,
      settings: context.adapterSettings,
    }),
  })
  const { data } = response.response
  if (
    !data ||
    !Array.isArray(data.positions) ||
    typeof data.totalPages !== 'number' ||
    typeof data.last !== 'boolean'
  ) {
    throw new AdapterError({ statusCode: 502, message: UNUSABLE_REPLY })
  }
  return { positions: data.positions, totalPages: data.totalPages, last: data.last }
}

export const fetchPositionsPage = async (
  requester: Requester,
  context: EndpointContext<BaseEndpointTypes>,
  transportName: string,
  tokens: TokenManager,
  portfolio: string,
  agreementNumber: string,
  page: number,
): Promise<PositionsReply> => {
  const requestKey = calculateHttpRequestKey<BaseEndpointTypes>({
    context,
    data: { portfolio, page, size: PAGE_SIZE, agreementNumber },
    transportName,
  })

  const accessToken = await tokens.getAccessToken()
  try {
    return await requestPositionsPage(
      requester,
      context,
      requestKey,
      accessToken,
      portfolio,
      agreementNumber,
      page,
    )
  } catch (error) {
    if (!(error instanceof AdapterError) || error.providerStatusCode !== 401) {
      throw toProviderError(error as AdapterError, PROVIDER_REJECTED)
    }
    const renewedToken = await tokens.renew()
    try {
      return await requestPositionsPage(
        requester,
        context,
        requestKey,
        renewedToken,
        portfolio,
        agreementNumber,
        page,
      )
    } catch (replayError) {
      throw toProviderError(replayError as AdapterError, PROVIDER_REJECTED)
    }
  }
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
  let last = false
  while (!last) {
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
    last = reply.last || page + 1 >= reply.totalPages
    page += 1
  }
  return positions
}
