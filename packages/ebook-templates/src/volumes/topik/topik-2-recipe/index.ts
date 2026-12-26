import '../../../series/topik/fonts.ts'
import '../../../series/topik/styles/series.css'
import './styles/palette.css'

import type { EbookVolumeDefinition } from '../../../core/kit/contract.ts'
import { topikSeriesCustomBlockRenderers } from '../../../series/topik/blocks/renderers.ts'
import { topikSeriesKit } from '../../../series/topik/kit.tsx'
import { topikRecipeManifest } from './manifest.ts'

export { topikRecipeManifest } from './manifest.ts'

export const topikRecipeVolume: EbookVolumeDefinition = {
  ...topikRecipeManifest,
  kit: topikSeriesKit,
  customBlockRenderers: topikSeriesCustomBlockRenderers,
}
