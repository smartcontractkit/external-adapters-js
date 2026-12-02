import { WebSocketClassProvider } from '@chainlink/external-adapter-framework/transports'
import {
  mockWebSocketProvider,
  MockWebsocketServer,
  setEnvVariables,
  TestAdapter,
} from '@chainlink/external-adapter-framework/util/testing-utils'
import FakeTimers from '@sinonjs/fake-timers'
import { mockWebSocketServer } from './fixtures'

describe('execute', () => {
  let mockWsServer: MockWebsocketServer | undefined
  let testAdapter: TestAdapter
  let oldEnv: NodeJS.ProcessEnv
  let spy: jest.SpyInstance
  const wsEndpoint = 'ws://localhost:9090'

  const v3Data = {
    feedId: '0x0003',
  }
  const v8Data = {
    endpoint: 'rwa-v8',
    feedId: '0x0008',
  }

  const v11Data = {
    endpoint: 'deutscheBoerse-v11',
    feedId: '0x000b5',
  }

  const v7Data = {
    endpoint: 'exchangeRate-v7',
    feedId: '0x0007',
  }

  const v3WithResultPath = {
    feedId: '0x0003',
    resultPath: 'price',
  }

  const v3WithResultPathAndDecimals = {
    feedId: '0x0003',
    resultPath: 'bid',
    decimals: 8,
  }

  const v8WithResultPath = {
    endpoint: 'rwa-v8',
    feedId: '0x0008',
    resultPath: 'midPrice',
  }

  const v7WithResultPath = {
    endpoint: 'exchangeRate-v7',
    feedId: '0x0007',
    resultPath: 'exchangeRate',
  }

  const v7WithResultPathAndDecimals = {
    endpoint: 'exchangeRate-v7',
    feedId: '0x0007',
    resultPath: 'exchangeRate',
    decimals: 8,
  }

  const v11WithResultPathAndDecimals = {
    endpoint: 'deutscheBoerse-v11',
    feedId: '0x000b5',
    resultPath: 'mid',
    decimals: 8,
  }

  // The v8 fixture report has marketStatus 2 (open), the v11 fixture report has marketStatus 0 (unknown)
  const v8WithMarketStatus = {
    endpoint: 'rwa-v8',
    feedId: '0x0008',
    resultPath: 'midPrice',
    allowedMarketStatuses: ['closed', 'open'],
  }

  const v11WithMarketStatus = {
    endpoint: 'deutscheBoerse-v11',
    feedId: '0x000b5',
    resultPath: 'mid',
    allowedMarketStatuses: ['unknown', 'regular'],
  }

  const v8WithMarketStatusNotAllowed = { ...v8WithMarketStatus, allowedMarketStatuses: ['closed'] }

  const v11WithMarketStatusNotAllowed = {
    ...v11WithMarketStatus,
    allowedMarketStatuses: ['regular', 'post_market'],
  }

  beforeAll(async () => {
    oldEnv = JSON.parse(JSON.stringify(process.env))
    process.env.WS_API_ENDPOINT = wsEndpoint
    process.env.API_USERNAME = 'fake-username'
    process.env.API_PASSWORD = 'fake-password'

    // Start mock web socket server
    mockWebSocketProvider(WebSocketClassProvider)
    mockWsServer = mockWebSocketServer(wsEndpoint)

    const adapter = (await import('./../../src')).adapter
    testAdapter = await TestAdapter.startWithMockedCache(adapter, {
      clock: FakeTimers.install(),
      testAdapter: {} as TestAdapter<never>,
    })

    // Mock Date.now to return a fixed timestamp so snapshots stay stable when requests are added/removed
    const mockDate = new Date('2001-01-01T11:11:11.111Z')
    spy = jest.spyOn(Date, 'now').mockReturnValue(mockDate.getTime())

    // Send initial requests to start background execute and wait for cache to be filled with results.
    // Base requests (no resultPath/decimals)
    await testAdapter.request(v3Data)
    await testAdapter.request(v8Data)
    await testAdapter.request(v11Data)
    await testAdapter.request(v7Data)
    // Requests with resultPath and/or decimals
    await testAdapter.request(v3WithResultPath)
    await testAdapter.request(v3WithResultPathAndDecimals)
    await testAdapter.request(v8WithResultPath)
    await testAdapter.request(v7WithResultPath)
    await testAdapter.request(v7WithResultPathAndDecimals)
    await testAdapter.request(v11WithResultPathAndDecimals)
    // Requests with allowedMarketStatuses the fixture reports match, and ones they do not
    await testAdapter.request(v8WithMarketStatus)
    await testAdapter.request(v11WithMarketStatus)
    await testAdapter.request(v8WithMarketStatusNotAllowed)
    await testAdapter.request(v11WithMarketStatusNotAllowed)
    await testAdapter.waitForCache(12)
  })

  afterAll(async () => {
    setEnvVariables(oldEnv)
    mockWsServer?.close()
    testAdapter.clock?.uninstall()
    spy.mockRestore()
    await testAdapter.api.close()
  })

  describe('crypto-v3 endpoint', () => {
    it('should return success', async () => {
      const response = await testAdapter.request(v3Data)
      expect(response.statusCode).toBe(200)
      expect(response.json()).toMatchSnapshot()
    })
  })

  describe('rwa-v8 endpoint', () => {
    it('should return success', async () => {
      const response = await testAdapter.request(v8Data)
      expect(response.statusCode).toBe(200)
      expect(response.json()).toMatchSnapshot()
    })
  })

  describe('deutscheBoerse-v11 endpoint', () => {
    it('should return success', async () => {
      const response = await testAdapter.request(v11Data)
      expect(response.statusCode).toBe(200)
      expect(response.json()).toMatchSnapshot()
    })
  })

  describe('exchangeRate-v7 endpoint', () => {
    it('should return success', async () => {
      const response = await testAdapter.request(v7Data)
      expect(response.statusCode).toBe(200)
      expect(response.json()).toMatchSnapshot()
    })
  })

  describe('report version aliases', () => {
    it.each([
      ['v3', { ...v3Data, endpoint: 'crypto-v3' }],
      ['v7', v7Data],
      ['v8', v8Data],
      ['v11', v11Data],
    ])('should resolve %s to the same response', async (alias, data) => {
      const response = await testAdapter.request({ ...data, endpoint: alias })
      const canonical = await testAdapter.request(data)
      expect(response.statusCode).toBe(200)
      expect(response.json()).toEqual(canonical.json())
    })
  })

  describe('crypto-v3 with resultPath', () => {
    it('should return price in result field', async () => {
      const response = await testAdapter.request(v3WithResultPath)
      expect(response.statusCode).toBe(200)
      const json = response.json()
      expect(json.result).toBe('120950127609218450000000')
      expect(json.data.price).toBe('120950127609218450000000')
      expect(json.data.bid).toBeDefined()
      expect(json.data.ask).toBeDefined()
    })
  })

  describe('crypto-v3 with resultPath and decimals', () => {
    it('should return scaled bid in result field', async () => {
      const response = await testAdapter.request(v3WithResultPathAndDecimals)
      expect(response.statusCode).toBe(200)
      const json = response.json()
      // bid 120945968265543240000000 scaled from 18 to 8 decimals
      expect(json.result).toBe('12094596826554')
      // data should still contain raw unscaled values
      expect(json.data.bid).toBe('120945968265543240000000')
    })
  })

  describe('rwa-v8 with resultPath', () => {
    it('should return midPrice in result field', async () => {
      const response = await testAdapter.request(v8WithResultPath)
      expect(response.statusCode).toBe(200)
      const json = response.json()
      expect(json.result).toBe('609515000000000000000')
      expect(json.data.midPrice).toBe('609515000000000000000')
    })
  })

  describe('exchangeRate-v7 with resultPath', () => {
    it('should return redemptionRate in result field', async () => {
      const response = await testAdapter.request(v7WithResultPath)
      expect(response.statusCode).toBe(200)
      const json = response.json()
      expect(json.result).toBe('1156789000000000000')
      expect(json.data.exchangeRate).toBe('1156789000000000000')
    })
  })

  describe('exchangeRate-v7 with resultPath and decimals', () => {
    it('should return scaled redemptionRate in result field', async () => {
      const response = await testAdapter.request(v7WithResultPathAndDecimals)
      expect(response.statusCode).toBe(200)
      const json = response.json()
      // redemptionRate 1156789000000000000 scaled from 18 to 8 decimals
      expect(json.result).toBe('115678900')
      // data should still contain raw unscaled values
      expect(json.data.exchangeRate).toBe('1156789000000000000')
    })
  })

  describe('deutscheBoerse-v11 with resultPath and decimals', () => {
    it('should return scaled mid in result field', async () => {
      const response = await testAdapter.request(v11WithResultPathAndDecimals)
      expect(response.statusCode).toBe(200)
      const json = response.json()
      // mid 225325000000000000000 scaled from 18 to 8 decimals
      expect(json.result).toBe('22532500000')
      // data should still contain raw unscaled values
      expect(json.data.mid).toBe('225325000000000000000')
    })
  })

  describe('allowedMarketStatuses', () => {
    it('rwa-v8 should return a report whose marketStatus is allowed', async () => {
      const response = await testAdapter.request(v8WithMarketStatus)
      expect(response.statusCode).toBe(200)
      expect(response.json().result).toBe('609515000000000000000')
      expect(response.json().data.marketStatus).toBe(2)
    })

    it('deutscheBoerse-v11 should return a report whose marketStatus is allowed', async () => {
      const response = await testAdapter.request(v11WithMarketStatus)
      expect(response.statusCode).toBe(200)
      expect(response.json().result).toBe('225325000000000000000')
      expect(response.json().data.marketStatus).toBe(0)
    })

    it('rwa-v8 should return a 503 for a report whose marketStatus is not allowed', async () => {
      const response = await testAdapter.request(v8WithMarketStatusNotAllowed)
      expect(response.statusCode).toBe(503)
      expect(response.json().errorMessage).toBe(
        'Market status not allowed: got open, allowed [closed] (feedId 0x0008)',
      )
    })

    it('deutscheBoerse-v11 should return a 503 for a report whose marketStatus is not allowed', async () => {
      const response = await testAdapter.request(v11WithMarketStatusNotAllowed)
      expect(response.statusCode).toBe(503)
      expect(response.json().errorMessage).toBe(
        'Market status not allowed: got unknown, allowed [regular, post_market] (feedId 0x000b5)',
      )
    })

    it('should reject an empty list', async () => {
      const response = await testAdapter.request({
        ...v8WithMarketStatus,
        allowedMarketStatuses: [],
      })
      expect(response.statusCode).toBe(400)
      expect(response.json().error.message).toContain('allowedMarketStatuses must not be empty')
    })

    it('should reject a value that is not an array', async () => {
      const response = await testAdapter.request({
        ...v8WithMarketStatus,
        allowedMarketStatuses: 'open',
      })
      expect(response.statusCode).toBe(400)
    })

    it('should reject a numeric status', async () => {
      const response = await testAdapter.request({
        ...v8WithMarketStatus,
        allowedMarketStatuses: [2],
      })
      expect(response.statusCode).toBe(400)
    })

    it('should reject a status name the endpoint does not have', async () => {
      const response = await testAdapter.request({
        ...v8WithMarketStatus,
        allowedMarketStatuses: ['pre_market'],
      })
      expect(response.statusCode).toBe(400)
    })

    it.each([
      ['crypto-v3', v3Data],
      ['exchangeRate-v7', v7Data],
    ])(
      '%s should reject the parameter, since its reports have no market status',
      async (name, data) => {
        const response = await testAdapter.request({ ...data, allowedMarketStatuses: ['open'] })
        expect(response.statusCode).toBe(400)
        expect(response.json().error.message).toBe(
          `allowedMarketStatuses is not supported by the ${name} endpoint, whose reports have no market status`,
        )
      },
    )
  })
})
