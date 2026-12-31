import { LoggerFactoryProvider } from '@chainlink/external-adapter-framework/util'
import { ExchangeRateTransport } from '../../src/transport/exchange-rate'

LoggerFactoryProvider.set()

describe('ExchangeRateTransport', () => {
  it('writes a 502 cache entry when the RPC call fails instead of throwing', async () => {
    const transport = new ExchangeRateTransport()
    const write = jest.fn()
    ;(transport as any).name = 'crypto'
    ;(transport as any).responseCache = { write }
    ;(transport as any).fraxEthPrice = {
      getPrices: jest.fn().mockRejectedValue(new Error('RPC timeout')),
    }

    await transport.handleRequest({} as any, { priceType: 'high' } as any)

    expect(write).toHaveBeenCalledTimes(1)
    const [, entries] = write.mock.calls[0]
    expect(entries).toHaveLength(1)
    expect(entries[0].response.statusCode).toBe(502)
    expect(entries[0].response.errorMessage).toContain('RPC timeout')
  })
})
