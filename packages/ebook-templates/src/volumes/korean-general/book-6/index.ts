import '../../../series/korean-general/styles/series.css'
import './styles/palette.css'

import type { EbookVolumeDefinition } from '../../../core/kit/contract.ts'
import { koreanGeneralSeriesKit } from '../../../series/korean-general/kit.tsx'
import { koreanGeneralBook6Manifest } from './manifest.ts'

export { koreanGeneralBook6Manifest } from './manifest.ts'

export const koreanGeneralBook6Volume: EbookVolumeDefinition = {
  ...koreanGeneralBook6Manifest,
  kit: koreanGeneralSeriesKit,
}
