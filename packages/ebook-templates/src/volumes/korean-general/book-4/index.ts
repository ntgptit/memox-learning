import '../../../series/korean-general/styles/series.css'
import './styles/palette.css'

import type { EbookVolumeDefinition } from '../../../core/kit/contract.ts'
import { koreanGeneralSeriesKit } from '../../../series/korean-general/kit.tsx'
import { koreanGeneralBook4Manifest } from './manifest.ts'

export { koreanGeneralBook4Manifest } from './manifest.ts'

export const koreanGeneralBook4Volume: EbookVolumeDefinition = {
  ...koreanGeneralBook4Manifest,
  kit: koreanGeneralSeriesKit,
}
