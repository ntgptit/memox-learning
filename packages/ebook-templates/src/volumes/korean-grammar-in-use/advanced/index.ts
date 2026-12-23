import '@fontsource/noto-serif-kr/400.css'
import '@fontsource/noto-serif-kr/700.css'
import '@fontsource/nanum-pen-script/400.css'
import '@fontsource/nanum-brush-script/400.css'
import '../../../series/korean-grammar-in-use/styles/series.css'
import './styles/palette.css'

import type { EbookVolumeDefinition } from '../../../core/kit/contract.ts'
import { kgiuAdvancedKit } from './kit/kit.tsx'
import { kgiuAdvancedManifest } from './manifest.ts'

export { kgiuAdvancedManifest } from './manifest.ts'

export const kgiuAdvancedVolume: EbookVolumeDefinition = {
  ...kgiuAdvancedManifest,
  kit: kgiuAdvancedKit,
}
