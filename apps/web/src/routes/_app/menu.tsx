import { createFileRoute } from '@tanstack/react-router'

import { MenuPage } from '@/app/shell/menu-page'

export const Route = createFileRoute('/_app/menu')({
  staticData: { nav: 'menu' },
  component: MenuPage,
})
