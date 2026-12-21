import { createFileRoute } from '@tanstack/react-router'

import { catalogueTabOf, type CatalogueTab } from '@/features/admin'
import { CatalogueScreen } from '@/features/admin/screens/catalogue-screen'

function CataloguePage() {
  const { tab } = Route.useSearch()
  const navigate = Route.useNavigate()
  return <CatalogueScreen tab={tab} onTabChange={(next: CatalogueTab) => void navigate({ search: { tab: next }, replace: true, resetScroll: false })} />
}

export const Route = createFileRoute('/_admin/admin/catalogue')({
  validateSearch: (search: Record<string, unknown>): { tab: CatalogueTab } => ({ tab: catalogueTabOf(search['tab']) }),
  component: CataloguePage,
})
