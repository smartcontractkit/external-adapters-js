import { LoggerFactoryProvider } from '@chainlink/external-adapter-framework/util'

LoggerFactoryProvider.set()

import { WalletTransport } from '../../src/transport/wallet'
import { sign } from '../../src/transport/utils'

describe('WalletTransport.requestWallets', () => {
  it('regenerates timestamp and signature for every paginated request', async () => {
    const transport = new WalletTransport()
    transport.settings = {
      API_ENDPOINT: 'https://api.prime.coinbase.com',
      ACCESS_KEY: 'access-key',
      PASSPHRASE: 'passphrase',
      SIGNING_KEY: 'signing-key',
    } as any
    transport.endpointName = 'wallet'
    transport.name = 'wallet'

    const now = jest.spyOn(Date, 'now')
    now.mockReturnValueOnce(1_700_000_000_000).mockReturnValueOnce(1_700_000_001_000)

    const request = jest
      .fn()
      .mockResolvedValueOnce({
        response: {
          data: {
            wallets: [{ id: '1', address: 'addr-1' }],
            pagination: { has_next: true, next_cursor: 'cursor-1' },
          },
        },
      })
      .mockResolvedValueOnce({
        response: {
          data: {
            wallets: [{ id: '2', address: 'addr-2' }],
            pagination: { has_next: false, next_cursor: '' },
          },
        },
      })
    transport.requester = { request } as any

    const wallets = await transport.requestWallets('portfolio', ['BTC'], 'vault', 10, '')

    expect(wallets).toHaveLength(2)
    expect(request).toHaveBeenCalledTimes(2)

    const firstConfig = request.mock.calls[0][1]
    const secondConfig = request.mock.calls[1][1]
    expect(firstConfig.url).toContain('cursor=&')
    expect(secondConfig.url).toContain('cursor=cursor-1')
    expect(secondConfig.headers['X-CB-ACCESS-TIMESTAMP']).toBe('1700000001')
    expect(secondConfig.headers['X-CB-ACCESS-SIGNATURE']).toBe(
      sign(`1700000001GET${secondConfig.url}`, 'signing-key'),
    )
    expect(secondConfig.headers['X-CB-ACCESS-SIGNATURE']).not.toBe(
      firstConfig.headers['X-CB-ACCESS-SIGNATURE'],
    )
    now.mockRestore()
  })
})
