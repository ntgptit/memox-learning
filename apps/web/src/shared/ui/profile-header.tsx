import type { ComponentProps, ReactNode } from 'react'

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { cn } from '@/shared/lib/utils'

export interface ProfileHeaderProps extends Omit<ComponentProps<'div'>, 'children'> {
  name: string
  email: string | null
  initial: string
  pictureUrl: string | null
  action?: ReactNode
  as?: 'h1' | 'h2'
}

export function ProfileHeader({ name, email, initial, pictureUrl, action, as: Heading = 'h1', className, ...props }: ProfileHeaderProps) {
  return (
    <div data-slot="profile-header" className={cn('flex items-center gap-4 md:gap-5', className)} {...props}>
      <Avatar size="xl">
        {pictureUrl === null ? null : <AvatarImage src={pictureUrl} alt="" />}
        <AvatarFallback>{initial}</AvatarFallback>
      </Avatar>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <Heading className={cn('wrap-anywhere text-foreground', Heading === 'h1' ? 'type-title' : 'type-heading')}>{name}</Heading>
        {email === null ? null : <p className="truncate type-meta text-muted-foreground">{email}</p>}
      </div>
      {action === undefined ? null : <div className="shrink-0">{action}</div>}
    </div>
  )
}
