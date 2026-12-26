import type { EbookStrategies } from '../strategies/contracts.ts'
import type { EbookCoreKit, EbookOptionalCapabilities, EbookTemplateKit } from './contract.ts'

export interface EbookKitInput {
  coreKit: EbookCoreKit
  optionalCapabilities?: EbookOptionalCapabilities
  strategies: EbookStrategies
}

export interface EbookKitOverrides {
  coreKit?: Partial<EbookCoreKit>
  optionalCapabilities?: Partial<EbookOptionalCapabilities>
  strategies?: Partial<EbookStrategies>
}

export type DefinedEbookTemplateKit = EbookTemplateKit

const builtKits = new WeakSet<object>()

export function isBuiltEbookKit(value: unknown): value is EbookTemplateKit {
  return typeof value === 'object' && value !== null && builtKits.has(value)
}

export function defineEbookKit(input: EbookKitInput): EbookTemplateKit {
  const coreKit = Object.freeze({ ...input.coreKit })
  const strategies = Object.freeze({ ...input.strategies })
  const optionalCapabilities =
    input.optionalCapabilities === undefined ? undefined : Object.freeze({ ...input.optionalCapabilities })
  const kit = Object.freeze(
    optionalCapabilities === undefined
      ? { coreKit, strategies }
      : { coreKit, optionalCapabilities, strategies },
  ) as EbookTemplateKit
  builtKits.add(kit)
  return kit
}

export function extendEbookKit(base: EbookTemplateKit, overrides: EbookKitOverrides): EbookTemplateKit {
  const mergedStrategies: EbookStrategies = {
    ...base.strategies,
    ...overrides.strategies,
  }
  const hasOptional = base.optionalCapabilities !== undefined || overrides.optionalCapabilities !== undefined
  return defineEbookKit({
    coreKit: { ...base.coreKit, ...overrides.coreKit },
    optionalCapabilities: hasOptional
      ? { ...base.optionalCapabilities, ...overrides.optionalCapabilities }
      : undefined,
    strategies: mergedStrategies,
  })
}
