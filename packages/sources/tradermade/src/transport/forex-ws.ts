import { BaseEndpointTypes } from '../endpoint/forex'
import { TraderMadeWebsocketReverseMappingTransport } from './utils'
import { EndpointContext } from '@chainlink/external-adapter-framework/adapter'

interface Message {
  symbol: string
  ts: string
  bid: number
  ask: number
  mid: number
}

export type WsTransportTypes = BaseEndpointTypes & {
  Provider: {
    WsMessage: Message
  }
}

export const config = {
  url: (context: EndpointContext<WsTransportTypes>) => {
    wsTransport.apiKey = context.adapterSettings.WS_API_KEY as string
    return context.adapterSettings.WS_API_ENDPOINT
  },
  handlers: {
    message(message: Message) {
      if (!message || typeof message.symbol !== 'string' || !Number.isFinite(message.mid)) {
        return []
      }
      const pair = wsTransport.getReverseMapping(message.symbol.toUpperCase())

      if (!pair) {
        return []
      }
      const providerTimestamp = Number(message.ts)
      return [
        {
          params: pair,
          response: {
            data: {
              result: message.mid,
            },
            result: message.mid,
            timestamps: Number.isFinite(providerTimestamp)
              ? { providerIndicatedTimeUnixMs: providerTimestamp }
              : undefined,
          },
        },
      ]
    },
  },
  builders: {},
}

export const wsTransport: TraderMadeWebsocketReverseMappingTransport =
  new TraderMadeWebsocketReverseMappingTransport(config)
