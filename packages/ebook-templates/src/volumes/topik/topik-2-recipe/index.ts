import { topikSeriesCustomBlockRenderers, topikSeriesKit } from '../../../series/topik/index.ts'
import './styles/palette.css'

import type { EbookVolumeDefinition } from '../../../core/kit/contract.ts'
import { topikRecipeManifest } from './manifest.ts'

export { topikRecipeManifest } from './manifest.ts'

export const topikRecipeVolume: EbookVolumeDefinition = {
  ...topikRecipeManifest,
  kit: topikSeriesKit,
  customBlockRenderers: topikSeriesCustomBlockRenderers,
}
