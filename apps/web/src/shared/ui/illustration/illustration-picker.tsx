import { ChevronDownIcon, ShuffleIcon } from 'lucide-react'
import { useId } from 'react'

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { useT } from '@/shared/hooks/use-t'
import { ILLUSTRATION_KEYS, isIllustrationKey, resolveIllustrationKey } from '@/shared/lib/illustration-key'
import { cn } from '@/shared/lib/utils'

import { CoverIllustration } from './cover-illustration'
import { COVER_ILLUSTRATIONS } from './cover-illustration-set'

const DEFAULT = 'default'

export interface IllustrationPickerProps {
  value: number | null
  onValueChange: (key: number | null) => void
  seed?: string
  disabled?: boolean
  defaultOpen?: boolean
  className?: string
}

function Paper({ children }: { children: React.ReactNode }) {
  return <span className="scheme-paper grid size-10 place-items-center overflow-hidden rounded-lg bg-object">{children}</span>
}

export function IllustrationPicker({ value, onValueChange, seed, disabled = false, defaultOpen = false, className }: IllustrationPickerProps) {
  const t = useT()
  const ids = { label: useId(), current: useId() }
  const chosen = isIllustrationKey(value) ? value : null
  const shownKey = seed === undefined ? chosen : resolveIllustrationKey(chosen, seed)
  const shownName = shownKey === null ? null : t(COVER_ILLUSTRATIONS[shownKey]!.name)
  const current = chosen !== null ? shownName : shownName === null ? t('common.illustrationPicker.default') : t('common.illustrationPicker.defaultNamed', { name: shownName })
  return (
    <Collapsible data-slot="illustration-picker" defaultOpen={defaultOpen} className={cn('flex min-w-0 flex-col', className)}>
      <CollapsibleTrigger disabled={disabled} aria-labelledby={ids.label} aria-describedby={ids.current} className="group flex w-full min-w-0 items-center gap-3 py-2">
        <span className="grid size-12 shrink-0 place-items-center rounded-xl border border-border bg-card">
          <Paper>{shownKey === null ? <ShuffleIcon aria-hidden="true" className="size-5 text-object-muted-foreground" /> : <CoverIllustration illustrationKey={shownKey} seed={seed ?? ''} className="size-9" />}</Paper>
        </span>
        <span className="flex min-w-0 flex-1 flex-col items-start">
          <span id={ids.label} className="type-item text-foreground">
            {t('common.illustrationPicker.label')}
          </span>
          <span id={ids.current} className="truncate type-meta text-muted-foreground">
            {current}
          </span>
        </span>
        <ChevronDownIcon aria-hidden="true" className="size-5 shrink-0 text-primary transition-transform group-data-panel-open:rotate-180 motion-reduce:transition-none" />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <RadioGroup
          aria-label={t('common.illustrationPicker.grid')}
          value={chosen === null ? DEFAULT : String(chosen)}
          onValueChange={(next: unknown) => onValueChange(next === DEFAULT ? null : Number(next))}
          disabled={disabled}
          className="flex flex-wrap gap-2 pt-2 pb-4"
        >
          <RadioGroupItem variant="choice" value={DEFAULT} aria-describedby={ids.current} className="mb-2">
            <Paper>{seed === undefined ? <ShuffleIcon aria-hidden="true" className="size-5 text-object-muted-foreground" /> : <CoverIllustration seed={seed} className="size-9" />}</Paper>
            <span className="flex min-w-0 flex-col self-center">
              <span className="type-item">{t('common.illustrationPicker.default')}</span>
              <span className="type-meta text-muted-foreground">{t('common.illustrationPicker.defaultHint')}</span>
            </span>
          </RadioGroupItem>
          {ILLUSTRATION_KEYS.map((key) => (
            <RadioGroupItem key={key} variant="tile" value={String(key)} aria-label={t(COVER_ILLUSTRATIONS[key]!.name)}>
              <Paper>
                <CoverIllustration illustrationKey={key} seed="" className="size-9" />
              </Paper>
            </RadioGroupItem>
          ))}
        </RadioGroup>
      </CollapsibleContent>
    </Collapsible>
  )
}
