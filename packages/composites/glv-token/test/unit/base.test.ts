import { LoggerFactoryProvider } from '@chainlink/external-adapter-framework/util'

LoggerFactoryProvider.set()

import { GlvPriceTransport } from '../../src/transport/price'

describe('BaseGlvTransport metadata refresh', () => {
  it('shares one in-flight refresh across concurrent cache misses', async () => {
    const transport = new GlvPriceTransport()
    let resolveTokenInfo: () => void = () => undefined
    const tokenInfo = jest.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveTokenInfo = resolve
        }),
    )
    const marketInfo = jest.fn(async () => undefined)
    ;(transport as any).tokenInfo = tokenInfo
    ;(transport as any).marketInfo = marketInfo

    const first = (transport as any).refreshMetadata()
    const second = (transport as any).refreshMetadata()

    expect(tokenInfo).toHaveBeenCalledTimes(1)
    expect(marketInfo).toHaveBeenCalledTimes(1)

    resolveTokenInfo()
    await Promise.all([first, second])

    expect((transport as any).metadataRefreshPromise).toBeUndefined()
  })

  it('logs refresh failures without rejecting callers', async () => {
    const transport = new GlvPriceTransport()
    ;(transport as any).tokenInfo = jest.fn().mockRejectedValue(new Error('metadata down'))
    ;(transport as any).marketInfo = jest.fn().mockResolvedValue(undefined)

    await expect((transport as any).refreshMetadata()).resolves.toBeUndefined()
    expect((transport as any).metadataRefreshPromise).toBeUndefined()
  })
})
