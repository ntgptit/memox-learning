import { Outlet } from '@tanstack/react-router'

export function AuthLayout() {
  return (
    <main id="main-content" className="flex min-h-dvh flex-col bg-background">
      <Outlet />
    </main>
  )
}
