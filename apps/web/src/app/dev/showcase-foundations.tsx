import { cn } from '@/shared/lib/utils'

import { ShowcaseSection } from './showcase-section'

const PAIRS = [
  ['background', 'bg-background text-foreground'],
  ['card', 'bg-card text-card-foreground'],
  ['muted', 'bg-muted text-muted-foreground'],
  ['secondary', 'bg-secondary text-secondary-foreground'],
  ['chip', 'bg-chip text-muted-foreground'],
  ['accent', 'bg-accent text-accent-foreground'],
  ['primary', 'bg-primary text-primary-foreground'],
  ['link on background', 'bg-background text-link'],
  ['subtle on background', 'bg-background text-subtle-foreground'],
  ['destructive', 'bg-destructive text-destructive-foreground'],
  ['destructive-muted', 'bg-destructive-muted text-destructive'],
  ['success', 'bg-success text-success-foreground'],
  ['success-muted', 'bg-success-muted text-success'],
  ['pillar-vocab', 'bg-pillar-vocab text-pillar-vocab-foreground'],
  ['pillar-exam', 'bg-pillar-exam text-pillar-exam-foreground'],
  ['pillar-story', 'bg-pillar-story text-pillar-story-foreground'],
  ['pillar-class', 'bg-pillar-class text-pillar-class-foreground'],
  ['pillar-progress', 'bg-pillar-progress text-pillar-progress-foreground'],
  ['pillar-award', 'bg-pillar-award text-pillar-award-foreground'],
  ['srs-box-0', 'bg-srs-box-0 text-srs-box-0-foreground'],
  ['srs-box-1', 'bg-srs-box-1 text-srs-box-1-foreground'],
  ['srs-box-2', 'bg-srs-box-2 text-srs-box-2-foreground'],
  ['srs-box-3', 'bg-srs-box-3 text-srs-box-3-foreground'],
  ['srs-box-4', 'bg-srs-box-4 text-srs-box-4-foreground'],
  ['srs-box-5', 'bg-srs-box-5 text-srs-box-5-foreground'],
  ['srs-box-6', 'bg-srs-box-6 text-srs-box-6-foreground'],
  ['srs-box-7', 'bg-srs-box-7 text-srs-box-7-foreground'],
  ['srs-box-8', 'bg-srs-box-8 text-srs-box-8-foreground'],
  ['tab-bar', 'bg-tab-bar text-muted-foreground'],
] as const

const SWATCHES = ['bg-border', 'bg-input', 'bg-ring', 'bg-chart-1', 'bg-chart-2', 'bg-chart-3', 'bg-chart-4', 'bg-chart-5'] as const

const ROLES = [
  ['type-display', 'Luyện thi'],
  ['type-title', 'Bộ thẻ của tôi'],
  ['type-heading', 'Tiếp tục học'],
  ['type-item', 'Món ăn Hàn Quốc'],
  ['type-lead', 'Ôn từ mọi bộ gốc theo thứ tự đến hạn.'],
  ['type-body', 'Ôn từ mọi bộ gốc theo thứ tự đến hạn.'],
  ['type-meta', '12 thẻ, 6 cần ôn'],
  ['type-label', 'KO → VI'],
  ['type-button', 'Ôn tập 14 thẻ'],
  ['type-nav', 'Luyện thi'],
  ['type-stat', '1.248'],
  ['type-input', 'Nhập nghĩa của từ'],
  ['type-tab', 'Lớp học'],
] as const

export function ShowcaseFoundations() {
  return (
    <>
      <ShowcaseSection id="color" title="Màu (cặp nền và chữ)" note="Token của index.css; tối theo hệ thống. Không hồng (24.N1). Chip trụ cột tối: màu trụ cột 18 % trên surface.">
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {PAIRS.map(([name, classes]) => (
            <li key={name} className={cn('flex h-18 flex-col justify-end rounded-2xl border border-border p-3 type-label', classes)}>
              {name}
            </li>
          ))}
        </ul>
        <ul className="flex flex-wrap gap-2" aria-label="Màu điểm">
          {SWATCHES.map((swatch) => (
            <li key={swatch} className="flex items-center gap-2 text-muted-foreground type-meta">
              <span aria-hidden="true" className={cn('size-6 rounded-full border border-border', swatch)} />
              {swatch.replace('bg-', '')}
            </li>
          ))}
        </ul>
        <div className="scheme-sepia flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-background p-4 text-foreground">
          <div className="flex flex-col gap-1">
            <span className="type-item">Nền đọc giấy ấm (.scheme-sepia)</span>
            <span className="type-meta text-muted-foreground">Giấy Hanji và mực nâu ấm dành riêng cho trình đọc Sách và Truyện</span>
          </div>
          <span className="rounded-xl border border-border bg-surface-raised px-3 py-1.5 text-link type-label">surface-raised</span>
        </div>
      </ShowcaseSection>
      <ShowcaseSection id="type" title="Chữ (thang B)" note="Một lớp type-* cho mỗi vai trò; điện thoại trước, máy tính từ 48rem. type-logo (800) chỉ cho wordmark của logo (mục Logo).">
        <ul className="flex flex-col gap-3">
          {ROLES.map(([role, text]) => (
            <li key={role} className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
              <span className="w-28 shrink-0 text-muted-foreground type-meta">{role}</span>
              <span className={role}>{text}</span>
            </li>
          ))}
        </ul>
      </ShowcaseSection>
    </>
  )
}
