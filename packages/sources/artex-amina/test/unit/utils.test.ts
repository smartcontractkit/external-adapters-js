import { AdapterError } from '@chainlink/external-adapter-framework/validation/error'
import { toProviderError } from '../../src/transport/utils'

const FALLBACK = 'The provider rejected the request'

const providerError = (providerStatusCode: number, errorResponse: unknown): AdapterError =>
  new AdapterError({ statusCode: 502, providerStatusCode, errorResponse })

describe('toProviderError', () => {
  it('publishes the text body of a provider rejection as the 502 message', () => {
    const error = toProviderError(providerError(403, 'Invented provider text'), FALLBACK)

    expect(error.message).toBe('Invented provider text')
    expect(error.statusCode).toBe(502)
    expect(error.providerStatusCode).toBe(403)
  })

  it('publishes the title of an object provider rejection as the 502 message', () => {
    const error = toProviderError(
      providerError(400, { title: 'Invented rejection title', status: 400 }),
      FALLBACK,
    )

    expect(error.message).toBe('Invented rejection title')
    expect(error.statusCode).toBe(502)
    expect(error.providerStatusCode).toBe(400)
  })

  it('falls back to the adapter text and the provider status when the rejection body has no text', () => {
    const error = toProviderError(providerError(500, { status: 500 }), FALLBACK)

    expect(error.message).toBe(`${FALLBACK} (status 500)`)
    expect(error.statusCode).toBe(502)
    expect(error.providerStatusCode).toBe(500)
  })
})
