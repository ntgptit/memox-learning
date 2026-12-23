import '@fontsource/noto-serif-kr/400.css'
import '@fontsource/noto-serif-kr/700.css'
import '@fontsource/nanum-pen-script/400.css'
import '@fontsource/nanum-brush-script/400.css'
import '../../../series/korean-grammar-in-use/styles/series.css'
import './styles/palette.css'

import type { EbookVolumeDefinition } from '../../../core/kit/contract.ts'
import { kgiuBeginnerKit } from './kit/kit.tsx'
import { kgiuBeginnerManifest } from './manifest.ts'

export { kgiuBeginnerManifest } from './manifest.ts'

export const kgiuBeginnerVolume: EbookVolumeDefinition = {
  ...kgiuBeginnerManifest,
  kit: kgiuBeginnerKit,
}
