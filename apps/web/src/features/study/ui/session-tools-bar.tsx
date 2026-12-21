import { SessionMenu, type SessionMenuProps } from './session-menu'
import { CardFontButton, SpeechRateButton } from './session-tools'

export interface SessionToolsProps {
  font: { languages: readonly string[]; modifierOf: (lang: string) => number; onChange: (lang: string, value: number) => void; disabled: boolean }
  rate: { rate: number; onChange: (rate: number) => void; hint?: { shown: boolean; onDismiss: () => void } } | null
  menu: SessionMenuProps
}

export function SessionToolsBar({ font, rate, menu }: SessionToolsProps) {
  return (
    <div className="flex shrink-0 items-center gap-1">
      <CardFontButton {...font} />
      {rate === null ? null : <SpeechRateButton {...rate} />}
      <SessionMenu {...menu} />
    </div>
  )
}
