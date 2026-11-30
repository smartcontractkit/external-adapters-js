import CensorList, {
  CensorKeyValue,
} from '@chainlink/external-adapter-framework/util/censor/censor-list'
import { Requester } from '@chainlink/external-adapter-framework/util/requester'
import { setEnvVariables } from '@chainlink/external-adapter-framework/util/testing-utils'
import { config } from '../../src/config'
import { TokenManager } from '../../src/transport/auth'

const USER_ID = 'test-user-id'
const PASSWORD = 'test-password'
const HMAC_SECRET = 'test-hmac-secret'
const ACCESS_TOKEN = 'test-access-token-1'
const REFRESH_TOKEN = 'test-refresh-token-1'

const ENV = {
  AMINA_USER_ID: USER_ID,
  AMINA_PASSWORD: PASSWORD,
  AMINA_HMAC_SECRET: HMAC_SECRET,
}

describe('TokenManager', () => {
  const requesterRequest = jest.fn()
  const requester = { request: requesterRequest } as unknown as Requester

  let oldEnv: NodeJS.ProcessEnv
  let previousCensorList: CensorKeyValue[]

  beforeAll(() => {
    oldEnv = { ...process.env }
    setEnvVariables(ENV)
    previousCensorList = CensorList.getAll()

    // The framework builds the setting entries when the adapter starts; the
    // token entries are added when a login reply stores the minted tokens.
    config.initialize()
    config.buildCensorList()
  })

  afterAll(() => {
    CensorList.set(previousCensorList)
    Object.keys(ENV).forEach((key) => {
      if (oldEnv[key] === undefined) {
        delete process.env[key]
      } else {
        process.env[key] = oldEnv[key]
      }
    })
  })

  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('registers the minted tokens in the censor list and keeps the setting entries', async () => {
    requesterRequest.mockResolvedValue({
      response: {
        status: 200,
        data: { accessToken: ACCESS_TOKEN, refreshToken: REFRESH_TOKEN },
      },
      timestamps: {
        providerDataRequestedUnixMs: 0,
        providerDataReceivedUnixMs: 0,
      },
    })

    const tokens = new TokenManager(
      requester,
      config.settings,
      'positions',
      'default_single_transport',
    )
    const accessToken = await tokens.getAccessToken()

    expect(accessToken).toBe(ACCESS_TOKEN)

    const entries = CensorList.getAll()
    const entryFor = (key: string): CensorKeyValue | undefined =>
      entries.find((entry) => entry.key === key)

    expect(entryFor('AMINA_ACCESS_TOKEN')?.value.test(ACCESS_TOKEN)).toBe(true)
    expect(entryFor('AMINA_REFRESH_TOKEN')?.value.test(REFRESH_TOKEN)).toBe(true)
    expect(entryFor('AMINA_PASSWORD')?.value.test(PASSWORD)).toBe(true)
    expect(entryFor('AMINA_HMAC_SECRET')?.value.test(HMAC_SECRET)).toBe(true)
  })
})
