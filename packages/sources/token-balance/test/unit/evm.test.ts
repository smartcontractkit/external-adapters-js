import { LoggerFactoryProvider } from '@chainlink/external-adapter-framework/util'

LoggerFactoryProvider.set()

import { ethers } from 'ethers'
import { ERC20TokenBalanceTransport } from '../../src/transport/evm'

describe('ERC20TokenBalanceTransport', () => {
  it('accepts zero-decimal tokens', async () => {
    const iface = new ethers.Interface([
      'function balanceOf(address account) external view returns (uint256)',
      'function decimals() external pure returns (uint8)',
    ])
    const decimalsData = iface.encodeFunctionData('decimals')
    const provider = {
      call: jest.fn(async ({ data }: { data: string }) => {
        if (data === decimalsData) {
          return iface.encodeFunctionResult('decimals', [0])
        }
        return iface.encodeFunctionResult('balanceOf', [42n])
      }),
    }
    const transport = new ERC20TokenBalanceTransport()
    transport.standardizedNetworkToProviderMap.set('ETHEREUM', provider as any)

    const response = await transport._handleRequest({
      addresses: [
        {
          network: 'ethereum',
          contractAddress: '0x0000000000000000000000000000000000000001',
          wallets: ['0x0000000000000000000000000000000000000002'],
          balanceOfSignature: 'function balanceOf(address account) external view returns (uint256)',
          decimalsSignature: 'function decimals() external pure returns (uint8)',
        },
      ],
    } as any)

    expect(response.statusCode).toBe(200)
    expect(response.result).toBe((42n * 10n ** 18n).toString())
    expect(response.data?.wallets[0].decimals).toBe(0)
  })
})
