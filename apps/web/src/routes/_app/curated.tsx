import { createFileRoute, Outlet } from '@tanstack/react-router'

export const Route = createFileRoute('/_app/curated')({
  component: Outlet,
})
