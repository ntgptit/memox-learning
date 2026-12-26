import '../../../series/topik/custom-blocks.schema.ts'

import type { EbookVolumeManifest } from '../../../core/kit/contract.ts'
import { CORE_BLOCK_KINDS } from '../../../core/schema/index.ts'

export const topikRecipeManifest: EbookVolumeManifest = {
  templateKey: 'topik/topik-2-recipe',
  templateVersion: 3,
  kitVersion: 1,
  supportedSchemaVersions: [1],
  supportedBlockKinds: CORE_BLOCK_KINDS,
  modes: ['crafted', 'reading'],
}
