import { Link, useNavigate } from '@tanstack/react-router'

import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button, buttonVariants } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { useAdminAccess } from '@/features/admin'
import { useAuth } from '@/features/auth'
import { useT } from '@/shared/hooks/use-t'
import { initialLetter } from '@/shared/lib/initial-letter'
import { NotificationDot } from '@/shared/ui'

import { SignOutConfirm } from './sign-out-confirm'
import { useSignOut } from './use-sign-out'
import { useSupportDot } from './use-support-dot'

function useInitial(): string {
  const { state } = useAuth()
  return initialLetter(state.status === 'signedIn' ? (state.session.user.email ?? '') : '')
}

export function PhoneAccountLink() {
  const t = useT()
  const supportDot = useSupportDot()
  return (
    <Link to="/menu" aria-label={supportDot ? t('nav.meSupportUnread') : t('nav.me')} className={buttonVariants({ variant: 'quiet', size: 'icon', className: 'relative' })}>
      <Avatar>
        <AvatarFallback>{useInitial()}</AvatarFallback>
      </Avatar>
      {supportDot ? <NotificationDot /> : null}
    </Link>
  )
}

export function AccountMenu({ canTeach }: { canTeach: boolean }) {
  const t = useT()
  const navigate = useNavigate()
  const initial = useInitial()
  const isAdmin = useAdminAccess() === 'granted'
  const signOut = useSignOut()
  const supportDot = useSupportDot()

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="quiet" size="icon" className="relative" aria-label={supportDot ? t('nav.accountSupportUnread') : t('nav.account')} />}>
          <Avatar size="lg">
            <AvatarFallback>{initial}</AvatarFallback>
          </Avatar>
          {supportDot ? <NotificationDot /> : null}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          <DropdownMenuGroup>
            <DropdownMenuItem render={<Link to="/stats" />}>{t('nav.area.progress')}</DropdownMenuItem>
            <DropdownMenuItem render={<Link to="/stats/streak" />}>{t('nav.streak')}</DropdownMenuItem>
            {canTeach ? <DropdownMenuItem render={<Link to="/teach" />}>{t('nav.area.teach')}</DropdownMenuItem> : null}
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuItem render={<Link to="/settings" />}>{t('nav.settings')}</DropdownMenuItem>
            <DropdownMenuItem render={<Link to="/help" />}>
              {t('nav.help')}
              {supportDot ? <span role="img" aria-label={t('support.entry.unread')} className="ml-auto size-2.25 shrink-0 rounded-full bg-primary" /> : null}
            </DropdownMenuItem>
            {isAdmin ? <DropdownMenuItem onClick={() => void navigate({ to: '/admin' })}>{t('nav.adminSite')}</DropdownMenuItem> : null}
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuItem disabled={signOut.signingOut} onClick={signOut.start}>
              {t('auth.signOut.button')}
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <SignOutConfirm state={signOut} />
    </>
  )
}
