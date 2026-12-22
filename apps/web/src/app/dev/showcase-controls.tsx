import { PlusIcon, SearchIcon, XIcon } from 'lucide-react'

import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group'
import { Label } from '@/components/ui/label'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'

import { FileField } from '@/shared/ui'

import { SAMPLE } from './showcase-samples'
import { PREVIEW_STATES, previewState, type PreviewState } from './preview-state'
import { Sample, ShowcaseSection, StateMatrix } from './showcase-section'

const BUTTON_VARIANTS = ['default', 'outline', 'secondary', 'ghost', 'quiet', 'destructive', 'link', 'right', 'wrong'] as const
const BUTTON_SIZES = [
  { size: 'lg', label: 'lg · 48 / 52 (nút chính)' },
  { size: 'default', label: 'default · 44' },
  { size: 'sm', label: 'sm · 36' },
] as const
const ICON_SIZES = [
  { size: 'icon-lg', label: 'icon-lg · 48' },
  { size: 'icon', label: 'icon · 44' },
  { size: 'icon-sm', label: 'icon-sm · 36' },
] as const
const PILLARS = ['vocab', 'exam', 'story', 'class', 'progress', 'award'] as const
const BADGE_VARIANTS = ['default', 'secondary', 'outline', 'success', 'destructive', 'vocab', 'exam', 'story', 'class', 'progress', 'award'] as const
const FIELD_STATES: readonly PreviewState[] = ['default', 'focus', 'invalid', 'disabled']

function ButtonCell({ variant, state }: { variant: (typeof BUTTON_VARIANTS)[number]; state: PreviewState }) {
  const loading = state === 'loading'
  return (
    <Button variant={variant} size={variant === 'default' ? 'lg' : 'default'} {...previewState(state)} disabled={loading || state === 'disabled'}>
      {loading ? <Spinner data-icon="inline-start" /> : null}
      {SAMPLE.shortLabel}
    </Button>
  )
}

export function ShowcaseControls() {
  return (
    <>
      <ShowcaseSection id="button" title="Button" note="Nút chính (lg, một nút mỗi view) cao 48 trên điện thoại, 52 trên máy tính; nút thường và nút của site quản trị 44; sm 36 và icon-sm 36 giữ hình nhưng vùng chạm 44 trên màn cảm ứng.">
        <StateMatrix rows={BUTTON_VARIANTS} states={[...PREVIEW_STATES, 'loading']} render={(variant, state) => <ButtonCell variant={variant} state={state} />} />
        <div className="flex flex-wrap items-end gap-6">
          {BUTTON_SIZES.map(({ size, label }) => (
            <Sample key={size} label={label}>
              <Button size={size}>
                <PlusIcon data-icon="inline-start" />
                {SAMPLE.shortLabel}
              </Button>
            </Sample>
          ))}
          {ICON_SIZES.map(({ size, label }) => (
            <Sample key={size} label={label}>
              <Button size={size} variant={size === 'icon-lg' ? 'default' : 'outline'} aria-label={SAMPLE.close}>
                {size === 'icon-lg' ? <PlusIcon /> : <XIcon />}
              </Button>
            </Sample>
          ))}
        </div>
        <Sample label="chữ dài" className="max-w-sm">
          <Button size="lg" className="max-w-full">
            <span className="truncate">{SAMPLE.longLabel}</span>
          </Button>
        </Sample>
        <Sample label="row: cả hàng cài đặt là nút (Đăng xuất, Đổi mật khẩu), mặc định và tắt" className="w-full max-w-md">
          <ul className="flex flex-col divide-y divide-border overflow-hidden rounded-3xl border border-border bg-card">
            <li className="flex">
              <Button variant="row" size="row">
                {SAMPLE.shortLabel}
              </Button>
            </li>
            <li className="flex">
              <Button variant="row" size="row" disabled>
                {SAMPLE.longLabel}
              </Button>
            </li>
          </ul>
        </Sample>
      </ShowcaseSection>

      <ShowcaseSection id="field" title="Field, Input, InputGroup, Textarea, Label" note="Ô nhập mặc định cao 44, bo 14, chữ 16 trên mọi màn; bản compact (dùng cho site quản trị và thanh tìm kiếm gọn) cao 36 trên màn chuột và tự nâng lên 44 trên màn cảm ứng; lỗi bằng aria-invalid trên ô và data-invalid trên Field.">
        <StateMatrix
          rows={['input', 'group'] as const}
          states={FIELD_STATES}
          render={(row, state) =>
            row === 'input' ? (
              <Input aria-label={SAMPLE.fieldLabel} placeholder={SAMPLE.placeholder} defaultValue={state === 'default' ? '' : SAMPLE.fieldValue} {...previewState(state)} />
            ) : (
              <InputGroup>
                <InputGroupAddon>
                  <SearchIcon />
                </InputGroupAddon>
                <InputGroupInput aria-label={SAMPLE.search} placeholder={SAMPLE.search} {...previewState(state)} />
              </InputGroup>
            )
          }
        />
        <div className="grid max-w-3xl gap-4 sm:grid-cols-2">
          <Sample label="mặc định · 44">
            <Input aria-label={SAMPLE.fieldLabel} placeholder={SAMPLE.placeholder} />
            <InputGroup>
              <InputGroupAddon>
                <SearchIcon />
              </InputGroupAddon>
              <InputGroupInput aria-label={SAMPLE.search} placeholder={SAMPLE.search} />
            </InputGroup>
          </Sample>
          <Sample label="compact · 36 (44 cảm ứng)">
            <Input size="compact" aria-label={SAMPLE.fieldLabel} placeholder={SAMPLE.placeholder} />
            <InputGroup size="compact">
              <InputGroupAddon>
                <SearchIcon />
              </InputGroupAddon>
              <InputGroupInput aria-label={SAMPLE.search} placeholder={SAMPLE.search} />
            </InputGroup>
          </Sample>
          <Sample label="inline cloze · 32 trong label 44">
            <p className="flex flex-wrap items-center gap-1.5 type-body text-foreground">
              <span>네,</span>
              <label className="relative inline-flex min-h-11 items-center align-middle">
                <Input size="inline" aria-label={SAMPLE.fieldLabel} placeholder="(1)" className="w-24 text-center" />
              </label>
              <span>도서관 열어요?</span>
            </p>
          </Sample>
        </div>
        <FieldGroup className="max-w-md">
          <Field>
            <FieldLabel htmlFor="dev-deck-name">{SAMPLE.fieldLabel}</FieldLabel>
            <Input id="dev-deck-name" defaultValue={SAMPLE.unbroken} />
            <FieldDescription>{SAMPLE.fieldHint}</FieldDescription>
          </Field>
          <Field data-invalid>
            <FieldLabel htmlFor="dev-deck-empty">{SAMPLE.fieldLabel}</FieldLabel>
            <Input id="dev-deck-empty" aria-invalid />
            <FieldError>{SAMPLE.fieldError}</FieldError>
          </Field>
          <Field data-disabled>
            <FieldLabel htmlFor="dev-deck-off">{SAMPLE.fieldLabel}</FieldLabel>
            <Input id="dev-deck-off" disabled defaultValue={SAMPLE.fieldValue} />
          </Field>
          <Field>
            <FieldLabel htmlFor="dev-search">{SAMPLE.search}</FieldLabel>
            <InputGroup>
              <InputGroupInput id="dev-search" placeholder={SAMPLE.search} />
              <InputGroupAddon align="inline-end">
                <InputGroupButton size="icon-sm" aria-label={SAMPLE.close}>
                  <XIcon />
                </InputGroupButton>
              </InputGroupAddon>
            </InputGroup>
          </Field>
          <Field>
            <FieldLabel htmlFor="dev-note">{SAMPLE.note}</FieldLabel>
            <Textarea id="dev-note" placeholder={SAMPLE.note} />
          </Field>
          <div className="flex items-center gap-3">
            <Label htmlFor="dev-deck-name">{SAMPLE.fieldLabel}</Label>
          </div>
        </FieldGroup>
      </ShowcaseSection>

      <ShowcaseSection id="file-field" title="FileField (shared/ui)" note="Chọn tệp bằng chữ của app, không bằng chữ của trình duyệt: ô tệp gốc vẫn là điều khiển (nhận tệp, tiêu điểm, nhãn của Field) nhưng ẩn; mặt nút là nhãn thứ hai của nó vẽ như nút outline; bên cạnh là tên tệp, số tệp hoặc Chưa chọn tệp.">
        <FieldGroup className="max-w-md">
          <Field>
            <FieldLabel htmlFor="dev-file">{SAMPLE.fieldLabel}</FieldLabel>
            <FileField id="dev-file" accept="image/*" onFiles={() => {}} />
          </Field>
          <Field data-invalid>
            <FieldLabel htmlFor="dev-file-many">{SAMPLE.fieldLabel}</FieldLabel>
            <FileField id="dev-file-many" multiple invalid onFiles={() => {}} />
            <FieldError>{SAMPLE.fieldError}</FieldError>
          </Field>
          <Field data-disabled>
            <FieldLabel htmlFor="dev-file-off">{SAMPLE.fieldLabel}</FieldLabel>
            <FileField id="dev-file-off" disabled busy onFiles={() => {}} />
          </Field>
        </FieldGroup>
      </ShowcaseSection>

      <ShowcaseSection id="badge" title="Badge, Avatar" note="Chip 28 px theo cặp nền và chữ của sáu trụ cột; chip là liên kết giữ hình nhưng vùng chạm 44 trên màn cảm ứng; ảnh đại diện tím nhạt.">
        <div className="flex flex-wrap gap-2">
          {BADGE_VARIANTS.map((variant) => (
            <Badge key={variant} variant={variant}>
              {variant}
            </Badge>
          ))}
        </div>
        <Sample label="chip là liên kết">
          {PILLARS.map((pillar) => (
            <Badge key={pillar} variant={pillar} render={<a href="#badge" />}>
              {pillar}
            </Badge>
          ))}
        </Sample>
        <div className="flex items-center gap-3">
          <Avatar size="sm">
            <AvatarFallback>H</AvatarFallback>
          </Avatar>
          <Avatar>
            <AvatarFallback>M</AvatarFallback>
          </Avatar>
          <Avatar size="lg">
            <AvatarFallback>T</AvatarFallback>
          </Avatar>
          <Avatar size="xl">
            <AvatarFallback>M</AvatarFallback>
          </Avatar>
        </div>
      </ShowcaseSection>
    </>
  )
}
