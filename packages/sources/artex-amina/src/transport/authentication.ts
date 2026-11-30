import { createHmac, randomUUID } from 'crypto'
import { BaseEndpointTypes } from '../endpoint/positions'

type PositionHeadersInput = {
  path: string
  accessToken: string
  agreementNumber: string
  settings: BaseEndpointTypes['Settings']
}

export const buildPositionHeaders = ({
  path,
  accessToken,
  agreementNumber,
  settings,
}: PositionHeadersInput): Record<string, string> => {
  const timestamp = String(Math.floor(Date.now() / 1000))
  const nonce = randomUUID()
  const message = ['GET', timestamp, nonce, path, settings.AMINA_USER_ID, agreementNumber].join(
    '\n',
  )
  const signature = createHmac('sha256', settings.AMINA_HMAC_SECRET)
    .update(message)
    .digest('base64')

  return {
    Authorization: `Bearer ${accessToken}`,
    'X-Request-Id': randomUUID(),
    'X-Correlation-Id': randomUUID(),
    'Amina-Nonce': nonce,
    'Amina-Timestamp': timestamp,
    'Amina-Uri': path,
    'Amina-Signature': signature,
    'Amina-Context-Agreement-Number': agreementNumber,
  }
}
