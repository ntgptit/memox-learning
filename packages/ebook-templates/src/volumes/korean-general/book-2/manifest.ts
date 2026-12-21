import type { EbookVolumeManifest } from '../../../core/kit/contract.ts'
import { CORE_BLOCK_KINDS, registerCustomBlockAlias } from '../../../core/schema/index.ts'
import {
  BOOK2_PRONUNCIATION_RULE_BOX_TYPE_ID,
  KOREAN_GENERAL_PRONUNCIATION_RULE_BOX_TYPE_ID,
} from '../../../series/korean-general/pronunciation-rule-box.schema.ts'

export { BOOK2_PRONUNCIATION_RULE_BOX_TYPE_ID, KOREAN_GENERAL_PRONUNCIATION_RULE_BOX_TYPE_ID }

registerCustomBlockAlias(BOOK2_PRONUNCIATION_RULE_BOX_TYPE_ID, KOREAN_GENERAL_PRONUNCIATION_RULE_BOX_TYPE_ID)

export const koreanGeneralBook2Manifest: EbookVolumeManifest = {
  templateKey: 'korean-general/book-2',
  templateVersion: 1,
  kitVersion: 1,
  supportedSchemaVersions: [1],
  supportedBlockKinds: CORE_BLOCK_KINDS,
  modes: ['crafted', 'reading'],
}
