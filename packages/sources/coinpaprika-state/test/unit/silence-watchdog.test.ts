import { EndpointContext } from '@chainlink/external-adapter-framework/adapter'
import { LoggerFactoryProvider } from '@chainlink/external-adapter-framework/util'
import { CoinpaprikaStateTransport, TransportTypes } from '../../src/transport/coinpaprika-state'

LoggerFactoryProvider.set()

describe('CoinpaprikaStateTransport silence watchdog', () => {
  it('reconnects an SSE stream that has been silent longer than the unresponsive TTL', async () => {
    const transport = new CoinpaprikaStateTransport()
    const manager = {
      connected: true,
      disconnect: jest.fn(async function (this: { connected: boolean }) {
        this.connected = false
      }),
      connect: jest.fn(async function (this: { connected: boolean }) {
        this.connected = true
      }),
    }
    ;(transport as unknown as { connectionManager: typeof manager }).connectionManager = manager
    ;(transport as unknown as { lastStreamDataAt: number }).lastStreamDataAt = Date.now() - 5_000

    const context = {
      endpointName: 'state',
      inputParameters: {},
      adapterSettings: {
        API_ENDPOINT: 'https://example.test',
        API_KEY: 'test',
        REQUEST_TIMEOUT_MS: 1000,
        BACKGROUND_EXECUTE_MS: 0,
        WS_SUBSCRIPTION_UNRESPONSIVE_TTL: 1000,
      },
    } as unknown as EndpointContext<TransportTypes>

    await transport.streamHandler(context, { desired: [], new: [], stale: [] })

    expect(manager.disconnect).toHaveBeenCalledTimes(1)
    expect(manager.connect).toHaveBeenCalledTimes(1)
  })
})
