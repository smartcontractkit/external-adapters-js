import { expose, ServerInstance } from '@chainlink/external-adapter-framework'
import { PriceAdapter } from '@chainlink/external-adapter-framework/adapter'
import {
  BaseSettingsDefinition,
  BaseSettingsDefinitionType,
} from '@chainlink/external-adapter-framework/config'
import { makeLogger } from '@chainlink/external-adapter-framework/util'
import { config } from './config'
import includes from './config/includes.json'
import { forex, live } from './endpoint'

export const adapter = new PriceAdapter({
  defaultEndpoint: live.name,
  name: 'TRADERMADE',
  config,
  endpoints: [forex, live],
  includes,
  rateLimiting: {
    tiers: {
      basic: {
        rateLimit1h: 1.369,
      },
      professional: {
        rateLimit1h: 13.69,
      },
      business: {
        rateLimit1h: 68.49,
      },
      advanced: {
        rateLimit1h: 342.46,
      },
      enterprise: {
        rateLimit1h: 833.33,
      },
      'enterprise-xl': {
        rateLimit1h: 1736.11,
      },
    },
  },
})

export const server = (): Promise<ServerInstance | undefined> => expose(adapter)

const logger = makeLogger('SettingsWorkaround')

// Remove validations for specific env vars since the basic Tradermade tier
// needs a background timeout longer than the framework's default max.
const removeSettingValidation = (settingName: keyof BaseSettingsDefinitionType) => {
  if (!BaseSettingsDefinition[settingName]) {
    logger.warn(
      `The setting "${settingName}" does not exist in the BaseSettingsDefinition, check if a new framework version broke the workaround.`,
    )
    return
  }
  ;(BaseSettingsDefinition[settingName] as unknown as { validate: undefined }).validate = undefined
}

removeSettingValidation('BACKGROUND_EXECUTE_TIMEOUT')
