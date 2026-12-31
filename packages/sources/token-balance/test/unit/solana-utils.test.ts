import { getToken } from '../../src/transport/solana-utils'

describe('getToken token filtering', () => {
  const mint = '4MmJVdwYN8LwvbGeCowYjSx7KoEi6BJWg8XXnW4fDDp6'
  const wallet = 'G7v3P9yPtBj1e3JN7B6dq4zbkrrW3e2ovdwAkSTKuUFG'

  it('matches token symbols case-insensitively', async () => {
    const connection = {
      getParsedTokenAccountsByOwner: jest.fn().mockResolvedValue({ value: [] }),
    } as any
    await getToken(
      [{ token: 'WBTC', contractAddress: mint, wallets: [wallet], network: 'SOLANA' }],
      'wbtc',
      connection,
    )
    expect(connection.getParsedTokenAccountsByOwner).toHaveBeenCalledTimes(1)
  })
})
