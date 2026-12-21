import { useState, type ReactNode } from 'react'

import { useAuth, useMyPermissions, usePermission } from '@/features/auth'
import { useFrameTitle } from '@/shared/hooks/use-frame-title'
import { useOnlineStatus } from '@/shared/hooks/use-online-status'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'
import { isValidDisplayName } from '@/shared/lib/learning-goal'
import { getSupabaseClient } from '@/infrastructure/supabase/client'

import { deactivateUser, deleteUser, grantRole, reactivateUser, revokeRole, sendPasswordReset, updateUserProfile } from '../data/user-admin'
import { coversAccount, coversPermissions } from '../domain/role-cover'
import { MANAGED_ROLES, whyNotManageable } from '../domain/user-filter'
import { isLearningGoal } from '@/shared/lib/learning-goal'
import { useAccountAction } from '../hooks/use-account-action'
import { useRoleCatalogue } from '../hooks/use-role-catalogue'
import { useUserDetail } from '../hooks/use-user-detail'
import { AdminRoleDialog, DeactivateDialog, DeleteDialog, ResetPasswordDialog } from '../ui/account-dialogs'
import { ProfileDialog } from '../ui/profile-dialog'
import { UserDetailView, type UserRoleRow } from '../ui/user-detail-view'

const NO_PERMISSIONS: readonly string[] = []

type Asking = { kind: 'none' } | { kind: 'deactivate' } | { kind: 'delete' } | { kind: 'adminRole'; grant: boolean } | { kind: 'profile' } | { kind: 'resetPassword' }

export interface WalletRights {
  adjustCoins: boolean
  grantPremium: boolean
}

export interface UserDetailScreenProps {
  userId: string
  onDeleted: () => void
  coins?: (rights: WalletRights) => ReactNode
}

export function UserDetailScreen({ userId, onDeleted, coins }: UserDetailScreenProps) {
  const t = useT()
  const online = useOnlineStatus()
  const toast = useToast()
  const { state: auth, service } = useAuth()
  const viewerId = auth.status === 'signedIn' ? auth.session.user.id : ''
  const canManageAdmins = usePermission('admins.manage')
  const canAdjustCoins = usePermission('wallet.coins.adjust')
  const canGrantPremium = usePermission('premium.grant')
  const rights = {
    edit: usePermission('users.edit'),
    deactivate: usePermission('users.deactivate'),
    delete: usePermission('users.delete'),
    invite: usePermission('users.invite'),
  }
  const { state, reload } = useUserDetail(userId)
  const { run, busy } = useAccountAction(reload)
  const [asking, setAsking] = useState<Asking>({ kind: 'none' })
  const [reason, setReason] = useState('')
  const [reasonError, setReasonError] = useState(false)
  const [typed, setTyped] = useState('')
  const [name, setName] = useState('')
  const [nameError, setNameError] = useState(false)
  const [goal, setGoal] = useState('')
  const [sending, setSending] = useState(false)

  const user = state.status === 'ready' ? state.user : null
  useFrameTitle(user === null ? undefined : (user.displayName ?? user.email))
  const mine = useMyPermissions()
  const catalogue = useRoleCatalogue()
  const coverKnown = mine.status === 'ready' && catalogue.status !== 'loading'
  const myPermissions = mine.status === 'ready' ? mine.permissions : NO_PERMISSIONS
  const permissionsOf = (code: string) => catalogue.roles.find((role) => role.code === code)?.permissions ?? NO_PERMISSIONS
  const roleRows: UserRoleRow[] = [
    ...MANAGED_ROLES.map((code) => ({ code, name: t(`admin.users.roles.${code}`) })),
    ...catalogue.roles.filter((role) => !role.isSystem).map((role) => ({ code: role.code, name: role.name })),
  ].map((row) => ({ ...row, covered: !coverKnown || coversPermissions(myPermissions, permissionsOf(row.code)) }))
  const blocked = user === null ? null : whyNotManageable(user, viewerId, canManageAdmins, !coverKnown || coversAccount(myPermissions, user.roles, permissionsOf))
  const ask = (next: Asking) => {
    setReason('')
    setReasonError(false)
    setTyped('')
    setAsking(next)
  }
  const close = (open: boolean) => {
    if (!open && !busy) setAsking({ kind: 'none' })
  }
  const withReason = (go: (reason: string) => void) => {
    const text = reason.trim()
    if (text === '') {
      setReasonError(true)
      return
    }
    go(text)
  }
  const done = (ok: boolean) => ok && setAsking({ kind: 'none' })

  const editProfile = () => {
    if (user === null) return
    setName(user.displayName ?? '')
    setNameError(false)
    setGoal(isLearningGoal(user.learningGoal) ? user.learningGoal : '')
    setAsking({ kind: 'profile' })
  }
  const saveProfile = () => {
    if (user === null) return
    if (!isValidDisplayName(name)) return setNameError(true)
    const profile = { displayName: name.trim(), nativeLanguageId: user.nativeLanguageId, learningGoal: goal === '' ? null : goal }
    void run((client) => updateUserProfile(client, user.id, profile), t('admin.users.profile.saved')).then(done)
  }
  const resetPassword = () => {
    const client = getSupabaseClient()
    if (user === null || client === null || service === null) return
    setSending(true)
    sendPasswordReset(client, user.id, (email) => service.requestPasswordReset(email))
      .then(() => {
        toast.add({ title: t('admin.users.resetPassword.sent'), type: 'success' })
        setAsking({ kind: 'none' })
      })
      .catch(() => toast.add({ title: t('admin.users.resetPassword.failed'), type: 'error', priority: 'high' }))
      .finally(() => setSending(false))
  }

  const toggleRole = (role: string) => {
    if (user === null) return
    const grant = !user.roles.includes(role)
    if (role === 'admin') return ask({ kind: 'adminRole', grant })
    const name = roleRows.find((row) => row.code === role)?.name ?? role
    void run((client) => (grant ? grantRole(client, user.id, role) : revokeRole(client, user.id, role)), t(grant ? 'admin.users.roleGranted' : 'admin.users.roleRevoked', { role: name }))
  }

  const field = { reason, onReasonChange: (text: string) => (setReason(text), setReasonError(false)), reasonError, pending: busy }
  const dialogs =
    user === null ? null : (
      <>
        <DeactivateDialog
          open={asking.kind === 'deactivate'}
          onOpenChange={close}
          onConfirm={() => withReason((text) => void run((client) => deactivateUser(client, user.id, text), t('admin.users.deactivated')).then(done))}
          {...field}
        />
        <DeleteDialog
          open={asking.kind === 'delete'}
          onOpenChange={close}
          email={user.email}
          typed={typed}
          onTypedChange={setTyped}
          onConfirm={() => withReason((text) => void run((client) => deleteUser(client, user.id, user.email, text), t('admin.users.deleted'), onDeleted).then(done))}
          {...field}
        />
        <ProfileDialog
          open={asking.kind === 'profile'}
          onOpenChange={close}
          name={name}
          onNameChange={(text) => (setName(text), setNameError(false))}
          nameError={nameError}
          goal={goal}
          onGoalChange={setGoal}
          pending={busy}
          onSubmit={saveProfile}
        />
        <ResetPasswordDialog
          open={asking.kind === 'resetPassword'}
          onOpenChange={(open) => !open && !sending && setAsking({ kind: 'none' })}
          email={user.email}
          pending={sending}
          onConfirm={resetPassword}
        />
        <AdminRoleDialog
          open={asking.kind === 'adminRole'}
          onOpenChange={close}
          grant={asking.kind === 'adminRole' && asking.grant}
          email={user.email}
          pending={busy}
          onConfirm={() => {
            const grant = asking.kind === 'adminRole' && asking.grant
            const name = t('admin.users.roles.admin')
            void run((client) => (grant ? grantRole(client, user.id, 'admin') : revokeRole(client, user.id, 'admin')), t(grant ? 'admin.users.roleGranted' : 'admin.users.roleRevoked', { role: name })).then(done)
          }}
        />
      </>
    )

  return (
    <UserDetailView
      status={state.status === 'error' ? (online ? 'error' : 'offline') : state.status}
      user={user}
      blocked={blocked}
      rights={rights}
      busy={busy || !coverKnown}
      roleRows={roleRows}
      roleNames={catalogue.names}
      onRetry={reload}
      onDeactivate={() => ask({ kind: 'deactivate' })}
      onReactivate={() => void run((client) => reactivateUser(client, userId), t('admin.users.reactivated'))}
      onDelete={() => ask({ kind: 'delete' })}
      onToggleRole={toggleRole}
      onEditProfile={editProfile}
      onResetPassword={() => ask({ kind: 'resetPassword' })}
      coins={user === null || coins === undefined ? null : coins({ adjustCoins: canAdjustCoins && user.id !== viewerId, grantPremium: canGrantPremium && user.id !== viewerId })}
      dialogs={dialogs}
    />
  )
}
