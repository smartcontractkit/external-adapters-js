import { randomUUID } from 'crypto'
import CryptoJS from 'crypto-js'
import { BaseEndpointTypes } from '../endpoint/reserve'

interface SignatureParams {
  method: string
  path: string
  timestamp: number
  nonce: string
  userId: string
  agreementNumber: string
  hmacSecret: string
}

// HMAC-SHA256 over method, timestamp, nonce, path, user ID and agreement, one per line.
const signRequest = (params: SignatureParams): Record<string, string> => {
  const { method, path, timestamp, nonce, userId, agreementNumber, hmacSecret } = params
  const message = [method, timestamp, nonce, path, userId, agreementNumber].join('\n')
  const signature = CryptoJS.HmacSHA256(message, hmacSecret).toString(CryptoJS.enc.Base64)

  return {
    'Amina-Nonce': nonce,
    'Amina-Timestamp': timestamp.toString(),
    'Amina-Uri': path,
    'Amina-Signature': signature,
    'Amina-Context-Agreement-Number': agreementNumber,
  }
}

// The signed text is the path only: no host and no query string.
export const buildPositionHeaders = ({
  path,
  accessToken,
  agreementNumber,
  settings,
}: {
  path: string
  accessToken: string
  agreementNumber: string
  settings: BaseEndpointTypes['Settings']
}): Record<string, string> => {
  const signatureHeaders = signRequest({
    method: 'GET',
    path,
    timestamp: Math.floor(Date.now() / 1000),
    nonce: randomUUID(),
    userId: settings.AMINA_USER_ID,
    agreementNumber,
    hmacSecret: settings.AMINA_HMAC_SECRET,
  })

  return {
    Authorization: `Bearer ${accessToken}`,
    'X-Request-Id': randomUUID(),
    'X-Correlation-Id': randomUUID(),
    ...signatureHeaders,
  }
}
