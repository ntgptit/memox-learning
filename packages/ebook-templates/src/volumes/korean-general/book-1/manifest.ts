import '../../../series/korean-general/pronunciation-rule-box.schema.ts'

import type { EbookVolumeManifest } from '../../../core/kit/contract.ts'
import { CORE_BLOCK_KINDS } from '../../../core/schema/index.ts'

export const koreanGeneralBook1Manifest: EbookVolumeManifest = {
  templateKey: 'korean-general/book-1',
  templateVersion: 2,
  kitVersion: 1,
  supportedSchemaVersions: [1],
  supportedBlockKinds: CORE_BLOCK_KINDS,
  modes: ['crafted', 'reading'],
}
