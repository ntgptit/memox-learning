import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { AppLink } from '@/shared/ui'

const tab = 'relative flex h-full items-center rounded-full px-4 type-label text-muted-foreground motion-safe:transition motion-safe:duration-150 motion-safe:ease-out before:absolute before:-inset-y-1 before:inset-x-0 hover:text-foreground'
const activeTab = 'bg-segment-on text-foreground shadow-segment-on'

export function DeckAreaTabs({ current }: { current: 'mine' | 'curated' }) {
  const t = useT()
  return (
    <nav data-part="ph/seg" aria-label={t('deck.home.tab.label')} className="flex h-11 shrink-0 items-stretch rounded-full bg-chip p-1 inset-shadow-groove">
      <AppLink data-part="ph/seg/a" to="/decks" aria-current={current === 'mine' ? 'page' : undefined} className={cn(tab, current === 'mine' && activeTab)}>
        {t('deck.home.tab.mine')}
      </AppLink>
      <AppLink data-part="ph/seg/a-2" to="/curated" aria-current={current === 'curated' ? 'page' : undefined} className={cn(tab, current === 'curated' && activeTab)}>
        {t('curated.title')}
      </AppLink>
    </nav>
  )
}
