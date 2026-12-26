import '../../../series/korean-general/styles/series.css'
import './styles/palette.css'

import type { EbookVolumeDefinition } from '../../../core/kit/contract.ts'
import { koreanGeneralSeriesKit } from '../../../series/korean-general/kit.tsx'
import { koreanGeneralBook5Manifest } from './manifest.ts'

export { koreanGeneralBook5Manifest } from './manifest.ts'

export const koreanGeneralBook5Volume: EbookVolumeDefinition = {
  ...koreanGeneralBook5Manifest,
  kit: koreanGeneralSeriesKit,
}
