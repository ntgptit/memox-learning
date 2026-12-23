import type { EbookVolumeManifest } from '../../../core/kit/contract.ts'
import { CORE_BLOCK_KINDS } from '../../../core/schema/index.ts'

export const kgiuIntermediateManifest: EbookVolumeManifest = {
  templateKey: 'korean-grammar-in-use/intermediate',
  templateVersion: 1,
  kitVersion: 1,
  supportedSchemaVersions: [1],
  supportedBlockKinds: CORE_BLOCK_KINDS,
  modes: ['crafted', 'reading'],
}
