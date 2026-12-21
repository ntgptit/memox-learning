import { TypeIcon } from 'lucide-react'
import { useEffect, useState } from 'react'

import { Button } from '@/components/ui/button'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Popover, PopoverContent, PopoverDescription, PopoverHeader, PopoverTitle, PopoverTrigger } from '@/components/ui/popover'
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { Slider } from '@/components/ui/slider'
import { useFormFactor } from '@/shared/hooks/use-form-factor'
import { useT } from '@/shared/hooks/use-t'
import { CARD_FONT_MODIFIER_MAX, CARD_FONT_MODIFIER_MIN } from '@/shared/lib/card-font'
import { SPEECH_RATES } from '@/shared/lib/speech'

import { useLanguageName } from './use-language-name'

function FontSlider({ lang, modifier, onChange }: { lang: string; modifier: number; onChange: (value: number) => void }) {
  const t = useT()
  const name = useLanguageName(lang)
  const label = t('study.font.language', { language: name })
  return (
    <Field>
      <FieldLabel>{label}</FieldLabel>
      <Slider aria-label={label} min={CARD_FONT_MODIFIER_MIN} max={CARD_FONT_MODIFIER_MAX} step={1} value={modifier} onValueChange={(value) => onChange(Array.isArray(value) ? (value[0] ?? modifier) : value)} />
    </Field>
  )
}

export interface CardFontButtonProps {
  languages: readonly string[]
  modifierOf: (lang: string) => number
  onChange: (lang: string, value: number) => void
  disabled: boolean
}

export function CardFontButton({ languages, modifierOf, onChange, disabled }: CardFontButtonProps) {
  const t = useT()
  const desktop = useFormFactor() === 'desktop'
  const [open, setOpen] = useState(false)
  const trigger = <Button variant="quiet" size="icon" aria-label={t('study.font.title')} disabled={disabled} />
  const sliders = (
    <FieldGroup>
      {[...new Set(languages)].map((lang) => (
        <FontSlider key={lang} lang={lang} modifier={modifierOf(lang)} onChange={(value) => onChange(lang, value)} />
      ))}
    </FieldGroup>
  )
  if (desktop) {
    return (
      <Popover>
        <PopoverTrigger render={trigger}>
          <TypeIcon aria-hidden="true" />
        </PopoverTrigger>
        <PopoverContent align="end" className="w-76">
          <PopoverHeader>
            <PopoverTitle>{t('study.font.title')}</PopoverTitle>
            <PopoverDescription>{t('study.font.description')}</PopoverDescription>
          </PopoverHeader>
          {sliders}
        </PopoverContent>
      </Popover>
    )
  }
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger render={trigger}>
        <TypeIcon aria-hidden="true" />
      </SheetTrigger>
      <SheetContent side="bottom" closeLabel={t('common.close')}>
        <SheetHeader>
          <SheetTitle>{t('study.font.title')}</SheetTitle>
          <SheetDescription>{t('study.font.description')}</SheetDescription>
        </SheetHeader>
        <SheetBody>{sliders}</SheetBody>
      </SheetContent>
    </Sheet>
  )
}

export function SpeechRateButton({ rate, onChange, hint }: { rate: number; onChange: (rate: number) => void; hint?: { shown: boolean; onDismiss: () => void } | undefined }) {
  const t = useT()
  const next = SPEECH_RATES[(SPEECH_RATES.indexOf(rate) + 1) % SPEECH_RATES.length] ?? SPEECH_RATES[0]!
  const shown = hint?.shown === true
  const dismiss = hint?.onDismiss
  useEffect(() => {
    if (!shown || dismiss === undefined) return
    window.addEventListener('pointerdown', dismiss, true)
    window.addEventListener('keydown', dismiss, true)
    return () => {
      window.removeEventListener('pointerdown', dismiss, true)
      window.removeEventListener('keydown', dismiss, true)
    }
  }, [shown, dismiss])
  return (
    <Popover open={shown} onOpenChange={(open) => !open && dismiss?.()}>
      <PopoverTrigger
        render={<Button variant="quiet" size="sm" aria-label={`${t('study.speechRate.button')}: ${t('study.speechRate.value', { rate })}`} title={t('study.speechRate.hint')} onClick={() => onChange(next)} />}
      >
        {t('study.speechRate.value', { rate })}
      </PopoverTrigger>
      <PopoverContent align="end" initialFocus={false} className="w-auto max-w-64">
        <p className="type-body">{t('study.speechRate.hint')}</p>
      </PopoverContent>
    </Popover>
  )
}
