import { GlobeIcon } from 'lucide-react'
import { useRef } from 'react'

import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { LANGUAGE_NAME, SUPPORTED_LOCALES, type AppLocale } from '@/l10n/locales'
import { useT } from '@/shared/hooks/use-t'
import type { TextSize } from '@/shared/lib/text-size'
import { cn } from '@/shared/lib/utils'
import { centreOf, type RevealOrigin } from '@/shared/lib/view-transition'
import type { ThemePreference } from '@/shared/stores/appearance-store'

import { SelectSettingRow, SettingSection } from './setting-rows'

const THEMES: readonly ThemePreference[] = ['light', 'dark', 'system']
const TEXT_SIZES: readonly TextSize[] = ['sm', 'md', 'lg', 'xl']
const LANGUAGES = SUPPORTED_LOCALES.map((value) => ({ value, label: LANGUAGE_NAME[value] }))

function ThemePicture({ theme }: { theme: ThemePreference }) {
  if (theme === 'system') {
    return (
      <span aria-hidden="true" className="grid h-16 w-full grid-cols-2 overflow-hidden rounded-xl border border-border md:h-21.5">
        <span className="scheme-paper flex flex-col gap-1.5 bg-background p-2">
          <span className="block h-2 w-4/5 rounded-full bg-foreground opacity-85" />
          <span className="block h-2 w-3/5 rounded-full bg-primary" />
          <span className="block h-2 w-full rounded-full bg-border" />
        </span>
        <span className="dark flex flex-col gap-1.5 bg-background p-2">
          <span className="block h-2 w-4/5 rounded-full bg-foreground opacity-85" />
          <span className="block h-2 w-3/5 rounded-full bg-primary" />
          <span className="block h-2 w-full rounded-full bg-border" />
        </span>
      </span>
    )
  }
  return (
    <span aria-hidden="true" className={cn('flex h-16 w-full flex-col gap-1.5 rounded-xl border border-border bg-background p-2.5 md:h-21.5', theme === 'dark' ? 'dark' : 'scheme-paper')}>
      <span className="block h-2 w-3/5 rounded-full bg-foreground opacity-85" />
      <span className="block h-2 w-2/5 rounded-full bg-primary" />
      <span className="block h-2 w-4/5 rounded-full bg-border" />
    </span>
  )
}

export interface AppearanceViewProps {
  theme: ThemePreference
  textSize: TextSize
  locale: AppLocale
  dueToday: number
  onTheme: (theme: ThemePreference, from: RevealOrigin) => void
  onTextSize: (size: TextSize) => void
  onLocale: (locale: AppLocale) => void
}

function pressedOrigin(target: EventTarget | null): RevealOrigin | null {
  if (!(target instanceof Element)) return null
  return centreOf(target.closest('button') ?? target)
}

export function AppearanceView({ theme, textSize, locale, dueToday, onTheme, onTextSize, onLocale }: AppearanceViewProps) {
  const t = useT()
  const pressed = useRef<RevealOrigin | null>(null)
  return (
    <>
      <SettingSection label={t('settings.appearance.theme')} part="sgl" bare>
        <ToggleGroup
          data-part="themes"
          aria-label={t('settings.appearance.theme')}
          variant="option"
          size="option"
          value={[theme]}
          onPointerDownCapture={(event) => (pressed.current = pressedOrigin(event.target))}
          onKeyDownCapture={(event) => (pressed.current = pressedOrigin(event.target))}
          onValueChange={(value: string[]) => value[0] !== undefined && onTheme(value[0] as ThemePreference, pressed.current ?? pressedOrigin(document.activeElement) ?? { x: 0, y: 0 })}
          className="grid w-full grid-cols-3 gap-2 large-type:max-sm:grid-cols-1 md:gap-3.5"
        >
          {THEMES.map((option, index) => (
            <ToggleGroupItem key={option} value={option} data-part={index === 0 ? 'themes/theme' : `themes/theme-${index + 1}`} className="flex-col gap-2.5 p-2 md:p-3">
              <ThemePicture theme={option} />
              <span className="w-full text-left type-label">{t(`settings.appearance.theme.${option}`)}</span>
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </SettingSection>

      <SettingSection label={t('settings.appearance.textSize')} part="sgl-2" bare>
        <ToggleGroup data-part="seg" aria-label={t('settings.appearance.textSize')} value={[textSize]} onValueChange={(value: string[]) => value[0] !== undefined && onTextSize(value[0] as TextSize)} className="w-full max-w-full flex-wrap">
          {TEXT_SIZES.map((size) => (
            <ToggleGroupItem key={size} value={size}>
              {t(`settings.appearance.textSize.${size}`)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <div data-part="panel" className="flex flex-col gap-1 border-t border-border pt-4">
          <p className="type-label text-muted-foreground">{t('settings.appearance.previewLabel')}</p>
          <p className="type-item text-foreground">{t('settings.appearance.previewTitle', { count: dueToday })}</p>
          <p className="type-meta text-pretty text-muted-foreground">{t('settings.appearance.previewBody')}</p>
        </div>
      </SettingSection>

      <SettingSection label={t('settings.appearance.other')} part="sgl-3" groupPart="settings-group">
        <SelectSettingRow part="settings-group/row" icon={GlobeIcon} title={t('settings.appearance.language')} items={LANGUAGES} value={locale} onValueChange={onLocale} />
      </SettingSection>
    </>
  )
}
