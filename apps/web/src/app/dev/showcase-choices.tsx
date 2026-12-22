import { ChevronDownIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList } from '@/components/ui/combobox'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Popover, PopoverContent, PopoverDescription, PopoverHeader, PopoverTitle, PopoverTrigger } from '@/components/ui/popover'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Slider } from '@/components/ui/slider'
import { Switch } from '@/components/ui/switch'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Toggle } from '@/components/ui/toggle'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

import { previewState, type PreviewState } from './preview-state'
import { SAMPLE } from './showcase-samples'
import { Sample, ShowcaseSection, StateMatrix } from './showcase-section'

const LANGUAGES = [
  { value: null, label: SAMPLE.choosePlaceholder },
  { value: 'ko', label: 'Tiếng Hàn' },
  { value: 'vi', label: 'Tiếng Việt' },
  { value: 'long', label: SAMPLE.longLabel },
]
const CHOICE_STATES: readonly PreviewState[] = ['default', 'focus', 'invalid', 'disabled']

function LanguageSelect({ state = 'default', size, value = 'ko' }: { state?: PreviewState; size?: 'default' | 'sm'; value?: string | null }) {
  return (
    <Select items={LANGUAGES} defaultValue={value}>
      <SelectTrigger size={size} aria-label={SAMPLE.fieldLabel} className="w-full" {...previewState(state)}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          {LANGUAGES.map((item) => (
            <SelectItem key={item.label} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}

function LanguageCombobox({ size }: { size?: 'default' | 'compact' }) {
  const items = LANGUAGES.filter((item) => item.value !== null).map((item) => item.label)
  return (
    <Combobox items={items}>
      <ComboboxInput size={size} className="w-full" placeholder={SAMPLE.choosePlaceholder} aria-label={SAMPLE.fieldLabel} />
      <ComboboxContent>
        <ComboboxEmpty>{SAMPLE.emptyMatch}</ComboboxEmpty>
        <ComboboxList>
          {(item: string) => (
            <ComboboxItem key={item} value={item}>
              {item}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  )
}

export function ShowcaseChoices() {
  return (
    <>
      <ShowcaseSection id="select" title="Select" note="Ô chọn là ô nhập: mặc định 44, bản sm 36 trên màn chuột và tự nâng lên 44 trên cảm ứng, bo 14, chữ 16; truyền items cho gốc, ô trống là value null.">
        <StateMatrix rows={['select'] as const} states={CHOICE_STATES} render={(_row, state) => <LanguageSelect state={state} />} />
        <div className="grid max-w-3xl gap-4 sm:grid-cols-2">
          <Sample label="chưa chọn">
            <LanguageSelect value={null} />
          </Sample>
          <Sample label="quản trị · sm 36 (44 cảm ứng)">
            <LanguageSelect size="sm" />
          </Sample>
          <Sample label="chữ dài">
            <LanguageSelect value="long" />
          </Sample>
          <Field data-invalid>
            <FieldLabel>{SAMPLE.fieldLabel}</FieldLabel>
            <LanguageSelect state="invalid" value={null} />
            <FieldError>{SAMPLE.fieldError}</FieldError>
          </Field>
        </div>
      </ShowcaseSection>

      <ShowcaseSection id="combobox" title="Combobox" note="Ô chọn có gõ để lọc: ô nhập của InputGroup (mặc định 44, compact 36 trên chuột / 44 trên cảm ứng) và danh sách như Select; tìm trên máy chủ thì filter null và tự đưa items.">
        <div className="grid max-w-3xl gap-4 sm:grid-cols-2">
          <Sample label="gõ để lọc">
            <LanguageCombobox />
          </Sample>
          <Sample label="quản trị · compact 36 (44 cảm ứng)">
            <LanguageCombobox size="compact" />
          </Sample>
        </div>
      </ShowcaseSection>

      <ShowcaseSection id="toggle" title="ToggleGroup, Toggle" note="Chip lọc: nền nhạt khi tắt, tím nhạt khi bật; một lựa chọn trong nhóm (value là mảng); dưới 44 có vùng chạm 44 trên màn cảm ứng.">
        <ToggleGroup aria-label={SAMPLE.pairs} defaultValue={['all']}>
          {SAMPLE.pairChoices.map((pair) => (
            <ToggleGroupItem key={pair} value={pair === SAMPLE.pairChoices[0] ? 'all' : pair}>
              {pair}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <StateMatrix rows={['off', 'on'] as const} states={['default', 'hover', 'focus', 'disabled']} render={(row, state) => <Toggle defaultPressed={row === 'on'} {...previewState(state)}>{SAMPLE.shortLabel}</Toggle>} />
        <Sample label="viền · chữ dài">
          <Toggle variant="outline">{SAMPLE.longLabel}</Toggle>
        </Sample>
      </ShowcaseSection>

      <ShowcaseSection id="switch" title="Switch" note="Một cài đặt bật hoặc tắt, lưu ngay khi đổi (S42). Rãnh 46×28; khi tắt có viền 1 px đạt 3:1; vùng chạm 44.">
        <StateMatrix rows={['off', 'on'] as const} states={['default', 'focus', 'disabled']} render={(row, state) => <Switch aria-label={SAMPLE.shortLabel} defaultChecked={row === 'on'} {...previewState(state)} />} />
      </ShowcaseSection>

      <ShowcaseSection id="tabs" title="Tabs" note="Hai kiểu: ô chia đoạn 44 (nền nhạt, ô đang chọn trắng) cho hai đến ba phần cùng trang; gạch dưới tím cho các tab của một trang (trang đề).">
        <Tabs defaultValue="a">
          <TabsList>
            <TabsTrigger value="a">{SAMPLE.pairChoices[0]}</TabsTrigger>
            <TabsTrigger value="b">{SAMPLE.pairChoices[1]}</TabsTrigger>
            <TabsTrigger value="c" disabled>
              {SAMPLE.pairChoices[2]}
            </TabsTrigger>
          </TabsList>
        </Tabs>
        <Tabs defaultValue="a">
          <TabsList variant="line">
            <TabsTrigger value="a">{SAMPLE.shortLabel}</TabsTrigger>
            <TabsTrigger value="b">{SAMPLE.longLabel}</TabsTrigger>
          </TabsList>
          <TabsContent value="a" className="pt-4">
            <p className="type-body text-muted-foreground">{SAMPLE.note}</p>
          </TabsContent>
          <TabsContent value="b" className="pt-4">
            <p className="type-body text-muted-foreground">{SAMPLE.moreHint}</p>
          </TabsContent>
        </Tabs>
      </ShowcaseSection>

      <ShowcaseSection id="radio" title="RadioGroup" note="Chấm tròn cho lựa chọn trong biểu mẫu; biến thể choice là ô đáp án của câu thi: chọn thì viền và nền tím nhạt, lộ đáp án thì xanh (đúng) hoặc đỏ (sai), khoá khi đã kiểm tra.">
        <RadioGroup aria-label={SAMPLE.fieldLabel} defaultValue="a" className="flex flex-wrap gap-6">
          {(['a', 'b'] as const).map((value) => (
            <label key={value} className="flex items-center gap-3 type-body">
              <RadioGroupItem value={value} />
              {value === 'a' ? SAMPLE.shortLabel : SAMPLE.longLabel}
            </label>
          ))}
        </RadioGroup>
        <RadioGroup aria-label={SAMPLE.fieldLabel} defaultValue="2" className="max-w-xl">
          {(['1', '2', '3', '4'] as const).map((value) => (
            <RadioGroupItem key={value} value={value} variant="choice" tone={value === '3' ? 'right' : value === '4' ? 'wrong' : 'none'} disabled={value === '4'}>
              <span className="type-body">{value === '1' ? SAMPLE.longLabel : SAMPLE.shortLabel}</span>
            </RadioGroupItem>
          ))}
        </RadioGroup>
      </ShowcaseSection>

      <ShowcaseSection id="day" title="Button day" note="Ô ngày của lịch chuỗi (S38): nhạt khi chưa học, tím nhạt khi đã học (data-studied), viền tím khi đang chọn (data-selected), mờ với ngày chưa tới.">
        <div className="grid max-w-md grid-cols-4 gap-1.5">
          <Button variant="day" className="w-full">
            7
          </Button>
          <Button variant="day" className="w-full" data-studied="">
            8
          </Button>
          <Button variant="day" className="w-full" data-studied="" data-selected="true">
            9
          </Button>
          <Button variant="day" className="w-full" disabled>
            10
          </Button>
        </div>
      </ShowcaseSection>

      <ShowcaseSection id="checkbox" title="Checkbox, Collapsible" note="Ô chọn 20 px, viền đạt 3:1 trên nền; phần mở rộng (Thông tin thêm) là Collapsible.">
        <div className="flex flex-wrap items-center gap-6">
          {(['default', 'focus', 'disabled'] as const).map((state) => (
            <label key={state} className="flex items-center gap-3 type-body">
              <Checkbox {...previewState(state)} />
              {state}
            </label>
          ))}
          <label className="flex items-center gap-3 type-body">
            <Checkbox defaultChecked />
            {SAMPLE.shortLabel}
          </label>
        </div>
        <div className="max-w-md border-y border-border">
          <Collapsible>
            <CollapsibleTrigger className="group flex w-full items-center justify-between gap-3 py-4">
              <span className="flex flex-col items-start">
                <span className="type-item">{SAMPLE.moreTitle}</span>
                <span className="type-meta text-muted-foreground">{SAMPLE.moreHint}</span>
              </span>
              <ChevronDownIcon aria-hidden="true" className="size-5 text-primary transition-transform group-data-panel-open:rotate-180" />
            </CollapsibleTrigger>
            <CollapsibleContent>
              <p className="pb-4 type-body text-muted-foreground">{SAMPLE.note}</p>
            </CollapsibleContent>
          </Collapsible>
        </div>
        <div className="flex max-w-md flex-col gap-4">
          <Field>
            <FieldLabel>{SAMPLE.fieldLabel}</FieldLabel>
            <Slider aria-label={SAMPLE.fieldLabel} min={-5} max={10} step={1} defaultValue={3} />
          </Field>
          <Field data-disabled>
            <FieldLabel>{SAMPLE.longLabel}</FieldLabel>
            <Slider aria-label={SAMPLE.longLabel} min={-5} max={10} step={1} defaultValue={-5} disabled />
          </Field>
          <Popover>
            <PopoverTrigger render={<Button variant="outline" className="self-start" />}>{SAMPLE.moreTitle}</PopoverTrigger>
            <PopoverContent align="start" className="w-76">
              <PopoverHeader>
                <PopoverTitle>{SAMPLE.moreTitle}</PopoverTitle>
                <PopoverDescription>{SAMPLE.note}</PopoverDescription>
              </PopoverHeader>
            </PopoverContent>
          </Popover>
        </div>
      </ShowcaseSection>
    </>
  )
}
