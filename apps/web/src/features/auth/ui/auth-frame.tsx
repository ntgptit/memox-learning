import type { ReactNode } from 'react'

import { Badge } from '@/components/ui/badge'
import { useT } from '@/shared/hooks/use-t'
import { Logo } from '@/shared/ui'

import { AuthDesk } from './auth-desk'
import { AUTH_PILLARS } from './auth-pillar-icons'

export function AuthFrame({ children }: { children: ReactNode }) {
  const t = useT()
  return (
    <div data-slot="auth-frame" data-part="authbox" className="flex min-h-dvh flex-col xl:grid xl:grid-cols-41">
      <aside data-part="authbox/authl" className="@container flex min-w-0 flex-col bg-muted px-4 pt-5 pb-6 md:px-10 md:pt-8 md:pb-10 xl:col-span-21 xl:overflow-hidden xl:px-14 xl:py-10">
        <div data-part="authbox/authl/col" className="flex flex-col xl:mx-auto xl:w-135 xl:flex-1">
          <Logo label={t('auth.frame.brand')} data-part="authbox/authl/logo" className="self-start" />
          <p data-part="authbox/authl/h1" className="mt-8 max-w-140 type-title xl:mt-10">{t('auth.frame.headline')}</p>
          <p data-part="authbox/authl/lead" className="mt-4 hidden max-w-130 text-muted-foreground type-lead xl:block">{t('auth.frame.lead')}</p>
          <div data-part="authbox/authl/deskbox" className="hidden xl:mt-6 xl:flex xl:flex-1 xl:items-center xl:justify-center">
            <AuthDesk />
          </div>
          <ul data-part="authbox/authl/cl" aria-label={t('auth.frame.pillars')} className="mt-4 flex flex-wrap gap-2 xl:hidden">
            {AUTH_PILLARS.map((pillar, index) => (
              <li key={pillar.id}>
                <Badge variant={pillar.id} data-part={`authbox/authl/cl/chip${index === 0 ? '' : `-${index + 1}`}`}>
                  <pillar.icon data-icon="inline-start" />
                  {t(pillar.label)}
                </Badge>
              </li>
            ))}
          </ul>
        </div>
      </aside>
      <div data-part="authbox/authr" className="@container flex min-w-0 flex-1 justify-center px-4 pt-7 pb-10 md:px-10 md:pt-12 xl:col-span-20 xl:items-center xl:py-10">
        <div data-part="authbox/authr/authf" className="flex w-full max-w-100 flex-col gap-5">
          {children}
        </div>
      </div>
    </div>
  )
}

export function AuthHeading({ title, description }: { title: string; description?: string }) {
  return (
    <div data-part="authbox/authr/authf/head" className="flex flex-col gap-2">
      <h1 data-part="authbox/authr/authf/h1" className="type-title">
        {title}
      </h1>
      {description === undefined ? null : (
        <p data-part="authbox/authr/authf/meta" className="text-muted-foreground type-meta">
          {description}
        </p>
      )}
    </div>
  )
}
