import '../../../series/korean-general/styles/series.css'
import './styles/palette.css'

import type { EbookVolumeDefinition } from '../../../core/kit/contract.ts'
import { koreanGeneralSeriesKit } from '../../../series/korean-general/kit.tsx'
import { koreanGeneralBook3Manifest } from './manifest.ts'

export { koreanGeneralBook3Manifest } from './manifest.ts'

export const koreanGeneralBook3Volume: EbookVolumeDefinition = {
  ...koreanGeneralBook3Manifest,
  kit: koreanGeneralSeriesKit,
}
