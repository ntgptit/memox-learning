import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { AppLink } from '@/shared/ui'

const tab = 'flex h-11 items-center rounded-full px-4 type-label text-muted-foreground motion-safe:transition motion-safe:duration-150 motion-safe:ease-out hover:text-foreground md:h-10'
const activeTab = 'bg-segment-on text-foreground shadow-segment-on'

export function DeckAreaTabs({ current }: { current: 'mine' | 'curated' }) {
  const t = useT()
  return (
    <nav data-part="ph/seg" aria-label={t('deck.home.tab.label')} className="flex shrink-0 rounded-full bg-chip p-1 inset-shadow-groove">
      <AppLink data-part="ph/seg/a" to="/decks" aria-current={current === 'mine' ? 'page' : undefined} className={cn(tab, current === 'mine' && activeTab)}>
        {t('deck.home.tab.mine')}
      </AppLink>
      <AppLink data-part="ph/seg/a-2" to="/curated" aria-current={current === 'curated' ? 'page' : undefined} className={cn(tab, current === 'curated' && activeTab)}>
        {t('curated.title')}
      </AppLink>
    </nav>
  )
}
