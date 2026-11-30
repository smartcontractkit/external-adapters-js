import { makeLogger } from '@chainlink/external-adapter-framework/util'
import CensorList from '@chainlink/external-adapter-framework/util/censor/censor-list'
import { Requester } from '@chainlink/external-adapter-framework/util/requester'
import { AdapterError } from '@chainlink/external-adapter-framework/validation/error'
import { randomUUID } from 'crypto'
import { BaseEndpointTypes } from '../endpoint/positions'
import { toProviderError } from './utils'

const logger = makeLogger('AminaTokenManager')

const AUTH_PATH = '/api/b2c/v1/auth'
const AUTH_REJECTED = 'The provider rejected the auth request'
const AUTH_REPLY_ERROR = 'The auth reply did not contain an access token and a refresh token'

type AuthReply = {
  accessToken: string
  refreshToken: string
}

type AuthBody = {
  username?: string
  password?: string
  refreshToken?: string
}

// A minted token is not a setting, so the framework's censor list, which is
// built from the settings, does not know it. Register each new token, and keep
// the earlier entries: a log can still hold a token that was valid before a
// renewal.
const censorToken = (key: string, token: string) => ({
  key,
  value: new RegExp(token.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&'), 'g'),
})

export class TokenManager {
  private requester: Requester
  private settings: BaseEndpointTypes['Settings']
  private endpointName: string
  private transportName: string
  private accessToken?: string
  private refreshToken?: string

  constructor(
    requester: Requester,
    settings: BaseEndpointTypes['Settings'],
    endpointName: string,
    transportName: string,
  ) {
    this.requester = requester
    this.settings = settings
    this.endpointName = endpointName
    this.transportName = transportName
  }

  async getAccessToken(): Promise<string> {
    if (this.accessToken) {
      return this.accessToken
    }
    return this.login()
  }

  async renew(): Promise<string> {
    if (this.refreshToken) {
      const renewedToken = await this.refresh(this.refreshToken)
      if (renewedToken) {
        return renewedToken
      }
    }
    return this.login()
  }

  private async login(): Promise<string> {
    const reply = await this.requestAuth('login', {
      username: this.settings.AMINA_USER_ID,
      password: this.settings.AMINA_PASSWORD,
    })
    return this.storeTokens(reply)
  }

  private async refresh(refreshToken: string): Promise<string | undefined> {
    try {
      const reply = await this.requestAuth('refresh', { refreshToken })
      return this.storeTokens(reply)
    } catch (error) {
      if (error instanceof AdapterError && error.providerStatusCode === 401) {
        logger.debug('The provider refused the refresh token, logging in with the credentials')
        return undefined
      }
      throw error
    }
  }

  private async requestAuth(kind: string, data: AuthBody): Promise<AuthReply> {
    try {
      const response = await this.requester.request<AuthReply>(
        `${this.endpointName}-${this.transportName}-auth-${kind}`,
        {
          method: 'POST',
          baseURL: this.settings.API_ENDPOINT,
          url: AUTH_PATH,
          headers: {
            'Content-Type': 'application/json',
            'X-Request-Id': randomUUID(),
            'X-Correlation-Id': randomUUID(),
          },
          data,
        },
      )
      return response.response.data
    } catch (error) {
      throw toProviderError(error as AdapterError, AUTH_REJECTED)
    }
  }

  private storeTokens(reply: AuthReply): string {
    if (!reply.accessToken || !reply.refreshToken) {
      throw new AdapterError({ statusCode: 502, message: AUTH_REPLY_ERROR })
    }
    this.accessToken = reply.accessToken
    this.refreshToken = reply.refreshToken
    CensorList.set([
      ...CensorList.getAll(),
      censorToken('AMINA_ACCESS_TOKEN', reply.accessToken),
      censorToken('AMINA_REFRESH_TOKEN', reply.refreshToken),
    ])
    return reply.accessToken
  }
}
