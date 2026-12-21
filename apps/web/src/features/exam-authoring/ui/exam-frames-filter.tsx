import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useT } from '@/shared/hooks/use-t'

import type { FrameSkill } from '../domain/exam-frame'

export interface ExamFramesFilterValue {
  formatId: string | null
  skill: FrameSkill | null
}

export function ExamFramesFilter({ value, formats, onChange }: { value: ExamFramesFilterValue; formats: readonly { id: string; name: string }[]; onChange: (value: ExamFramesFilterValue) => void }) {
  const t = useT()
  const items = [{ value: null, label: t('admin.exams.frames.filter.allFormats') }, ...formats.map((format) => ({ value: format.id, label: format.name }))]
  return (
    <div data-filter-bar role="group" aria-label={t('admin.exams.frames.filter.label')} className="flex min-w-0 flex-wrap items-center gap-4">
      <Select items={items} value={value.formatId} onValueChange={(formatId: string | null) => onChange({ ...value, formatId })}>
        <SelectTrigger size="sm" className="w-full sm:w-64" aria-label={t('admin.exams.frames.filter.format')}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {items.map((item) => (
              <SelectItem key={item.value ?? 'all'} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
      <ToggleGroup aria-label={t('admin.exams.frames.filter.skill')} value={[value.skill ?? 'all']} onValueChange={(next: string[]) => next[0] !== undefined && onChange({ ...value, skill: next[0] === 'all' ? null : (next[0] as FrameSkill) })}>
        <ToggleGroupItem value="all">{t('admin.exams.frames.filter.allSkills')}</ToggleGroupItem>
        <ToggleGroupItem value="listening">{t('admin.exams.skills.listening')}</ToggleGroupItem>
        <ToggleGroupItem value="reading">{t('admin.exams.skills.reading')}</ToggleGroupItem>
      </ToggleGroup>
    </div>
  )
}
