import { expose, ServerInstance } from '@chainlink/external-adapter-framework'
import { PoRAdapter } from '@chainlink/external-adapter-framework/adapter/por'
import { config } from './config'
import { positions } from './endpoint'

export const adapter = new PoRAdapter({
  defaultEndpoint: positions.name,
  name: 'ARTEX_AMINA',
  config,
  endpoints: [positions],
})

export const server = (): Promise<ServerInstance | undefined> => expose(adapter)
