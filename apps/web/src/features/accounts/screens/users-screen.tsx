import { useState } from 'react'

import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useAdminTable } from '@/shared/hooks/use-admin-table'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'
import type { TableState } from '@/shared/lib/table-state'
import { createLogger } from '@/shared/logging/logger'

import { listUsersPage } from '../data/user-admin'
import { InviteError, inviteUser } from '../data/user-invite'
import { isInvitableEmail } from '../domain/invite-email'
import { USERS_TABLE } from '../domain/user-filter'
import { useRoleCatalogue } from '../hooks/use-role-catalogue'
import { InviteUserDialog } from '../ui/invite-user-dialog'
import { UsersView } from '../ui/users-view'

const log = createLogger('admin-users')

async function readUsers(state: TableState) {
  const client = getSupabaseClient()
  if (client === null) throw new Error('no client')
  return listUsersPage(client, state)
}

function useInvite(onSent: () => void) {
  const t = useT()
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [emailError, setEmailError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  const openDialog = (next: boolean) => {
    setOpen(next)
    if (!next) return
    setEmail('')
    setEmailError(null)
    setFormError(null)
  }
  const submit = () => {
    const address = email.trim()
    if (!isInvitableEmail(address)) {
      setEmailError(t('auth.error.emailInvalid'))
      return
    }
    const client = getSupabaseClient()
    if (client === null) return
    setEmailError(null)
    setFormError(null)
    setPending(true)
    inviteUser(client, address)
      .then(() => {
        toast.add({ title: t('admin.users.invite.sent', { email: address }), type: 'success' })
        setOpen(false)
        onSent()
      })
      .catch((error: unknown) => {
        log.warn('the invitation failed', error)
        setFormError(t(`admin.users.invite.failed.${error instanceof InviteError ? error.code : 'internal'}`))
      })
      .finally(() => setPending(false))
  }
  const dialog = (
    <InviteUserDialog
      open={open}
      onOpenChange={openDialog}
      email={email}
      onEmailChange={(text) => {
        setEmail(text)
        setEmailError(null)
      }}
      emailError={emailError}
      formError={formError}
      pending={pending}
      onSubmit={submit}
    />
  )
  return { openInvite: () => openDialog(true), dialog }
}

export function UsersScreen() {
  const table = useAdminTable(USERS_TABLE, readUsers, log)
  const { openInvite, dialog } = useInvite(table.reload)
  const { names } = useRoleCatalogue()
  return (
    <UsersView
      status={table.status}
      rows={table.rows}
      total={table.total}
      refreshing={table.refreshing}
      query={table.query}
      onQueryChange={table.onQueryChange}
      onClear={table.onClear}
      onRetry={table.reload}
      onInvite={openInvite}
      roleNames={names}
      dialog={dialog}
    />
  )
}
