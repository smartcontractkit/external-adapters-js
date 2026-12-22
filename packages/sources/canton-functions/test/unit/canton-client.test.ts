import { Requester } from '@chainlink/external-adapter-framework/util/requester'
import { CantonClient } from '../../src/shared/canton-client'

describe('CantonClient request keys', () => {
  const makeRequester = () =>
    ({
      request: jest.fn(async (_key: string, config: any) => ({
        response: {
          status: 200,
          data: { result: config.data.query ? [{ contractId: config.data.query.name }] : [] },
        },
      })),
    } as unknown as jest.Mocked<Requester>)

  it('uses distinct requester keys for distinct contract queries', async () => {
    const requester = makeRequester()
    const client = new CantonClient(requester, { AUTH_TOKEN: 'token', URL: 'http://canton' })

    await Promise.all([
      client.queryContractsByTemplate({ templateIds: ['T'], filter: { name: 'a' } }),
      client.queryContractsByTemplate({ templateIds: ['T'], filter: { name: 'b' } }),
    ])

    const keys = requester.request.mock.calls.map(([key]) => key)
    expect(new Set(keys).size).toBe(2)
    expect(keys[0]).toContain('"name":"a"')
    expect(keys[1]).toContain('"name":"b"')
  })

  it('uses distinct requester keys for distinct exercise payloads', async () => {
    const requester = makeRequester()
    const client = new CantonClient(requester, { AUTH_TOKEN: 'token', URL: 'http://canton' })

    await Promise.all([
      client.exerciseChoice({
        contractId: 'c1',
        templateId: 'T',
        choice: 'GetInfo',
        argument: {},
      }),
      client.exerciseChoice({
        contractId: 'c2',
        templateId: 'T',
        choice: 'GetInfo',
        argument: {},
      }),
    ])

    const keys = requester.request.mock.calls.map(([key]) => key)
    expect(new Set(keys).size).toBe(2)
  })
})
