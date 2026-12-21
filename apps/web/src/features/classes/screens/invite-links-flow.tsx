import { INVITE_DAYS, INVITE_LIMITS, useInviteLinks, type InviteDays, type InviteLimit } from '../hooks/use-invite-links'
import { InviteLinksSheet } from '../ui/invite-links-sheet'

const isDays = (value: string): value is InviteDays => (INVITE_DAYS as readonly string[]).includes(value)
const isLimit = (value: string): value is InviteLimit => (INVITE_LIMITS as readonly string[]).includes(value)

export function InviteLinksFlow({ classId, open, onOpenChange }: { classId: string; open: boolean; onOpenChange: (open: boolean) => void }) {
  const links = useInviteLinks(open ? classId : null)
  return (
    <InviteLinksSheet
      open={open}
      onOpenChange={onOpenChange}
      status={links.status}
      onRetry={links.retry}
      links={links.links}
      created={links.created}
      copiedId={links.copiedId}
      days={links.days}
      dayChoices={INVITE_DAYS}
      onDaysChange={(value) => isDays(value) && links.setDays(value)}
      limit={links.limit}
      limitChoices={INVITE_LIMITS}
      onLimitChange={(value) => isLimit(value) && links.setLimit(value)}
      busy={links.busy}
      onCreate={links.create}
      onRevoke={(id) => {
        const invite = links.links.find((item) => item.id === id)
        if (invite !== undefined) links.revoke(invite)
      }}
    />
  )
}
