import { ILLUSTRATION_KEYS } from '@/shared/lib/illustration-key'
import { useT } from '@/shared/hooks/use-t'
import { useState } from 'react'

import { CoverIllustration, DeckCover, IllustrationPicker, StoryBook } from '@/shared/ui'

import { COVER_ILLUSTRATIONS } from '@/shared/ui/illustration/cover-illustration-set'

import { ShowcaseSection } from './showcase-section'

function PickerSample() {
  const [saved, setSaved] = useState<number | null>(null)
  const [fresh, setFresh] = useState<number | null>(12)
  return (
    <div className="grid max-w-180 grid-cols-1 gap-8 lg:grid-cols-2">
      <IllustrationPicker value={saved} onValueChange={setSaved} seed="dev-deck" defaultOpen />
      <IllustrationPicker value={fresh} onValueChange={setFresh} />
    </div>
  )
}

export function ShowcaseIllustrations() {
  const t = useT()
  return (
    <ShowcaseSection
      id="illustrations"
      title="Minh hoạ mặc định (30)"
      note="ADR 0008, 24.N4: khoá 1…30 ổn định. Mỗi ô: hình rời, bìa bộ thẻ, bìa truyện cỡ m và cỡ s (đầu hàng, khoảng 32 px). Chờ chủ dự án duyệt cả bộ."
    >
      <ol className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 md:gap-x-6 lg:grid-cols-5">
        {ILLUSTRATION_KEYS.map((key) => {
          return (
            <li key={key} className="flex min-w-0 flex-col gap-3">
              <p className="type-label">
                {key}. {t(COVER_ILLUSTRATIONS[key]!.name)}
              </p>
              <div className="flex items-end gap-3">
                <CoverIllustration illustrationKey={key} seed="dev" named className="size-16" />
                <StoryBook title="이야기" titleLang="ko" level="Sơ cấp 1" size="s" illustration={{ key, seed: 'dev' }} />
              </div>
              <DeckCover pair="KO → VI" illustration={{ key, seed: 'dev' }} />
              <StoryBook title="이야기" titleLang="ko" level="Sơ cấp 1" illustration={{ key, seed: 'dev' }} />
            </li>
          )
        })}
      </ol>
      <PickerSample />
    </ShowcaseSection>
  )
}
