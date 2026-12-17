import { EndpointContext } from '@chainlink/external-adapter-framework/adapter'
import {
  WebSocketTransport,
  type WebsocketTransportGenerics,
} from '@chainlink/external-adapter-framework/transports'
import { makeLogger } from '@chainlink/external-adapter-framework/util'
import WebSocket from 'ws'

const logger = makeLogger('ProtobufWsTransport')

export class ProtobufWsTransport<
  T extends WebsocketTransportGenerics,
> extends WebSocketTransport<T> {
  private customHeartbeatInterval?: ReturnType<typeof setInterval>

  startCustomHeartbeat(intervalMs: number, cacheMaxAge: number): void {
    this.stopCustomHeartbeat() // Clear any existing interval
    this.stopHeartbeat()

    this.customHeartbeatInterval = setInterval(() => {
      if (this.wsConnection && this.wsConnection.readyState === WebSocket.OPEN) {
        logger.debug('Sending WebSocket ping')
        this.wsConnection.ping()
        // Liveness must come from received messages or pong frames, not from
        // successfully calling ping(), otherwise half-open sockets never fail over.
        void this.updateTTL(cacheMaxAge).catch((err) =>
          logger.error({ err }, 'Failed to update response cache TTL'),
        )
      }
    }, intervalMs)
  }

  stopCustomHeartbeat(): void {
    if (this.customHeartbeatInterval) {
      clearInterval(this.customHeartbeatInterval)
      this.customHeartbeatInterval = undefined
    }
  }

  private async updateTTL(ttl: number) {
    const params = await this.subscriptionSet.getAll()
    await this.responseCache.writeTTL(this.name, params, ttl)
  }

  override async establishWsConnection(
    context: EndpointContext<T>,
    url: string,
    options?: WebSocket.ClientOptions,
  ): Promise<WebSocket> {
    const ws = await super.establishWsConnection(context, url, options)

    const onActivity = (reason: 'ping' | 'pong') => {
      this.lastMessageReceivedAt = Date.now()
      logger.debug({ reason }, 'WS activity')
    }

    ws.on('ping', () => onActivity('ping'))
    ws.on('pong', () => onActivity('pong'))

    return ws
  }

  private toRawData(payload: unknown): Buffer | null {
    // Handle undefined/null payloads gracefully
    if (payload === undefined || payload === null) {
      return null
    }
    if (Buffer.isBuffer(payload)) {
      return payload
    }
    if (payload instanceof ArrayBuffer) {
      return Buffer.from(new Uint8Array(payload))
    }
    if (ArrayBuffer.isView(payload)) {
      const v = payload as ArrayBufferView
      return Buffer.from(v.buffer, v.byteOffset, v.byteLength)
    }
    if (typeof payload === 'string') {
      return Buffer.from(payload, 'utf8')
    }
    return Buffer.from(JSON.stringify(payload), 'utf8')
  }

  async sendMessages(_context: EndpointContext<T>, messages: unknown[]): Promise<void> {
    messages
      .map((m) => this.toRawData(m))
      .filter((m): m is Buffer => m !== null)
      .forEach((m) => this.wsConnection?.send(m))
  }

  deserializeMessage(data: WebSocket.Data): T['Provider']['WsMessage'] {
    if (Array.isArray(data) && data.every(Buffer.isBuffer)) {
      return Buffer.concat(data as Buffer[]) as unknown as T['Provider']['WsMessage']
    }
    if (Buffer.isBuffer(data)) {
      return data as unknown as T['Provider']['WsMessage']
    }
    if (data instanceof ArrayBuffer) {
      return Buffer.from(new Uint8Array(data)) as unknown as T['Provider']['WsMessage']
    }
    if (ArrayBuffer.isView(data)) {
      const v = data as ArrayBufferView
      return Buffer.from(
        v.buffer,
        v.byteOffset,
        v.byteLength,
      ) as unknown as T['Provider']['WsMessage']
    }
    return data as unknown as T['Provider']['WsMessage']
  }
}
