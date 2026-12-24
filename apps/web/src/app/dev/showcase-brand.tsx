import { Logo, LogoMark, LogoMonogram } from '@/shared/ui'

import { Sample, ShowcaseSection } from './showcase-section'

export function ShowcaseBrand() {
  return (
    <ShowcaseSection id="brand" title="Logo" note="Hướng B: chữ lồng MX khoét trong ô bo góc, một màu (token logo); wordmark MemoX type-logo 800, chữ X màu logo. Điện thoại dấu 24 và chữ 17, máy tính dấu 26 và chữ 19. Favicon và icon app sinh bằng scripts/brand-icons.mjs.">
      <div className="flex flex-wrap items-end gap-8">
        <Sample label="Dấu">
          <LogoMark className="text-logo" />
        </Sample>
        <Sample label="Dấu và wordmark">
          <Logo />
        </Sample>
        <Sample label="Nét chữ MX (nền mờ của khối tối)">
          <LogoMonogram className="size-16 text-logo" />
        </Sample>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Sample label="Trên nền tím (tone inverse)">
          <div className="flex w-full items-center rounded-2xl bg-primary px-4 py-5">
            <Logo tone="inverse" />
          </div>
        </Sample>
        <Sample label="Trên nền tối (token của chế độ tối)">
          <div className="dark flex w-full items-center rounded-2xl bg-background px-4 py-5">
            <Logo />
          </div>
        </Sample>
      </div>
    </ShowcaseSection>
  )
}
