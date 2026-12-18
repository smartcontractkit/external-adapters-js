import { AdapterInputError } from '@chainlink/external-adapter-framework/validation/error'
import CryptoJS from 'crypto-js'
import { BaseEndpointTypes } from '../endpoint/balance'

export const sign = (str: string, secret: string) => {
  const hash = CryptoJS.HmacSHA256(str, secret)
  return hash.toString(CryptoJS.enc.Base64)
}

export const serializeParams = (params: Record<string, unknown>): string => {
  const parts: string[] = []
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) continue
    if (Array.isArray(value)) {
      for (const item of value) {
        parts.push(`${encodeURIComponent(`${key}[]`)}=${encodeURIComponent(String(item))}`)
      }
    } else {
      parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    }
  }
  return parts.join('&')
}

export const buildSignedRequest = (
  method: string,
  path: string,
  params: Record<string, unknown>,
  signingKey: string,
  accessKey: string,
  passPhrase: string,
): { url: string; headers: Record<string, string> } => {
  const query = serializeParams(params)
  const signedPath = query ? `${path}?${query}` : path
  const timestamp = Math.floor(Date.now() / 1000)
  const signature = sign(`${timestamp}${method}${signedPath}`, signingKey)
  return {
    url: signedPath,
    headers: {
      'X-CB-ACCESS-KEY': accessKey,
      'X-CB-ACCESS-PASSPHRASE': passPhrase,
      'X-CB-ACCESS-SIGNATURE': signature,
      'X-CB-ACCESS-TIMESTAMP': String(timestamp),
      'Content-Type': 'application/json',
    },
  }
}

export const getApiKeys = (apiKey: string, config: BaseEndpointTypes['Settings']) => {
  if (apiKey) {
    const signingKeyName = `${apiKey}_SIGNING_KEY`
    const accessKeyName = `${apiKey}_ACCESS_KEY`
    const passPhraseName = `${apiKey}_PASSPHRASE`

    const signingKey = process.env[signingKeyName]
    const accessKey = process.env[accessKeyName]
    const passPhrase = process.env[passPhraseName]

    if (!signingKey || !accessKey || !passPhrase) {
      throw new AdapterInputError({
        statusCode: 400,
        message: `Missing '${signingKeyName}' or '${accessKeyName}' or '${passPhraseName}' environment variables.`,
      })
    }

    return [signingKey, accessKey, passPhrase]
  } else {
    return [config.SIGNING_KEY, config.ACCESS_KEY, config.PASSPHRASE]
  }
}
