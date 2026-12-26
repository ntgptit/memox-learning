import { defineEbookKit } from '../../../../core/kit/builder.ts'
import type { EbookTemplateKit } from '../../../../core/kit/contract.ts'
import {
  createSejongStrategies,
  sejongSeriesCoreKit,
  sejongSeriesOptionalCapabilities,
} from '../../../../series/sejong/kit.tsx'

export const sejong1Kit: EbookTemplateKit = defineEbookKit({
  coreKit: sejongSeriesCoreKit,
  optionalCapabilities: sejongSeriesOptionalCapabilities,
  strategies: createSejongStrategies(),
})
