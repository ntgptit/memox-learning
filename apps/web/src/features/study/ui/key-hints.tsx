import { useT } from '@/shared/hooks/use-t'

export interface KeyHint {
  cap: string
  label: string
}

export function KeyHints({ hints }: { hints: readonly KeyHint[] }) {
  const t = useT()
  return (
    <ul data-part="focusmain/keys" aria-label={t('study.keys.label')} className="hidden flex-wrap items-center justify-center gap-x-6 gap-y-2 text-muted-foreground type-meta md:flex">
      {hints.map((hint) => (
        <li key={hint.cap} className="flex items-center gap-2">
          <kbd className="inline-flex h-6 min-w-6 items-center justify-center rounded-md border border-border bg-background px-1.5 font-sans text-foreground shadow-key type-label">{hint.cap}</kbd>
          <span>{hint.label}</span>
        </li>
      ))}
    </ul>
  )
}
