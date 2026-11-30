import { AdapterError } from '@chainlink/external-adapter-framework/validation/error'

// The provider explains a rejection in the title of a JSON body or in the text
// of a plain body; the status alone is the fallback.
export const toProviderError = (error: AdapterError, fallback: string): AdapterError => {
  if (error.providerStatusCode === undefined) {
    return error
  }
  const body = error.errorResponse
  const title =
    typeof body === 'object' && body !== null && 'title' in body ? body.title : undefined
  const providerText = typeof body === 'string' ? body : title
  return new AdapterError({
    statusCode: 502,
    providerStatusCode: error.providerStatusCode,
    message:
      typeof providerText === 'string' && providerText.length > 0
        ? providerText
        : `${fallback} (status ${error.providerStatusCode})`,
  })
}
