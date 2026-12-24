import '@fontsource/noto-serif-kr/400.css'
import '@fontsource/noto-serif-kr/700.css'
import '@fontsource/nanum-pen-script/400.css'
import '@fontsource/nanum-brush-script/400.css'
import '../../../series/korean-grammar-in-use/styles/series.css'
import './styles/palette.css'

import type { EbookVolumeDefinition } from '../../../core/kit/contract.ts'
import { kgiuIntermediateKit } from './kit/kit.tsx'
import { kgiuIntermediateManifest } from './manifest.ts'

export { kgiuIntermediateManifest } from './manifest.ts'

export const kgiuIntermediateVolume: EbookVolumeDefinition = {
  ...kgiuIntermediateManifest,
  kit: kgiuIntermediateKit,
}
