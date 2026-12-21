import { useState } from 'react'

import { useMyPermissions, usePermission } from '@/features/auth'
import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useServerRead } from '@/infrastructure/supabase/use-server-read'
import { errorCode } from '@/shared/errors/error-code'
import { useAdminTable } from '@/shared/hooks/use-admin-table'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'
import type { TableState } from '@/shared/lib/table-state'
import { createLogger } from '@/shared/logging/logger'

import { deleteRole, listRoleHoldersPage, listRoles, type AdminRole, type RoleHolder } from '../data/role-admin'
import { grantRole, revokeRole, type AdminUserRow } from '../data/user-admin'
import { coversPermissions } from '../domain/role-cover'
import { canChangeRole, canEditPermissions } from '../domain/role-permissions'
import { ROLES_TABLE, selectedRole } from '../domain/role-table'
import { useUserSearch } from '../hooks/use-user-search'
import { DeleteRoleDialog, GrantRoleDialog, RevokeRoleDialog } from '../ui/role-dialogs'
import { RolesView } from '../ui/roles-view'
import { useRoleName } from '../ui/use-role-name'

const log = createLogger('admin-roles')

async function readHolders(state: TableState) {
  const client = getSupabaseClient()
  if (client === null) throw new Error('no client')
  return listRoleHoldersPage(client, state)
}

export function RolesScreen() {
  const t = useT()
  const toast = useToast()
  const roleName = useRoleName()
  const canManageAdmins = usePermission('admins.manage')
  const canManageRoles = usePermission('roles.manage')
  const mine = useMyPermissions()
  const myPermissions = mine.status === 'ready' ? mine.permissions : []
  const { state: rolesRead, reload: reloadRoles } = useServerRead(listRoles, 'the roles')
  const holders = useAdminTable(ROLES_TABLE, readHolders, log)
  const query = holders.query
  const reloadHolders = holders.reload
  const roles = rolesRead.status === 'ready' ? rolesRead.value : []
  const role = selectedRole(query)
  const current = roles.find((entry) => entry.code === role)
  const nameOf = (code: string) => roleName(roles.find((entry) => entry.code === code), code)
  const covers = (entry: AdminRole) => coversPermissions(myPermissions, entry.permissions)
  const changeable = (entry: AdminRole) => canChangeRole(entry.code, canManageAdmins) && covers(entry)

  const [granting, setGranting] = useState(false)
  const [picked, setPicked] = useState<AdminUserRow | null>(null)
  const [userQuery, setUserQuery] = useState('')
  const [grantRoleCode, setGrantRoleCode] = useState('')
  const [userError, setUserError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [revoking, setRevoking] = useState<RoleHolder | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [pending, setPending] = useState(false)
  const userSearch = useUserSearch(granting, userQuery)
  const grantable = roles.filter(changeable).map((entry) => ({ value: entry.code, label: nameOf(entry.code) }))

  const afterChange = () => {
    reloadHolders()
    reloadRoles()
  }
  const refusedWords = (error: unknown) => {
    const code = errorCode(error)
    return code === '23503' ? t('admin.roles.failed.unknownUser') : code === '42501' ? t('admin.users.failed.forbidden') : code === '23514' ? t('admin.users.failed.rule') : t('admin.users.failed')
  }

  const openGrant = () => {
    setPicked(null)
    setUserQuery('')
    setUserError(null)
    setFormError(null)
    setGrantRoleCode(grantable.some((entry) => entry.value === role) ? role : (grantable[0]?.value ?? ''))
    setGranting(true)
  }
  const submitGrant = () => {
    const client = getSupabaseClient()
    if (picked === null) return setUserError(t('admin.roles.pickUserRequired'))
    if (picked.roles.includes(grantRoleCode)) return setUserError(t('admin.roles.alreadyHolds'))
    if (client === null || grantRoleCode === '') return
    setPending(true)
    setFormError(null)
    grantRole(client, picked.id, grantRoleCode)
      .then(() => {
        toast.add({ title: t('admin.users.roleGranted', { role: nameOf(grantRoleCode) }), type: 'success' })
        setGranting(false)
        afterChange()
      })
      .catch((error: unknown) => {
        if (errorCode(error) === '23503') setUserError(t('admin.roles.failed.unknownUser'))
        else setFormError(refusedWords(error))
      })
      .finally(() => setPending(false))
  }
  const confirmRevoke = () => {
    const client = getSupabaseClient()
    if (client === null || revoking === null) return
    setPending(true)
    revokeRole(client, revoking.id, role)
      .then(() => {
        toast.add({ title: t('admin.users.roleRevoked', { role: nameOf(role) }), type: 'success' })
        setRevoking(null)
        afterChange()
      })
      .catch((error: unknown) => toast.add({ title: refusedWords(error), type: 'error', priority: 'high' }))
      .finally(() => setPending(false))
  }

  const confirmDelete = () => {
    const client = getSupabaseClient()
    if (client === null || current === undefined) return
    setPending(true)
    deleteRole(client, current.code)
      .then(() => {
        toast.add({ title: t('admin.roles.deleted', { role: current.name }), type: 'success' })
        setDeleting(false)
        holders.onQueryChange({ filters: {}, search: '' })
        reloadRoles()
      })
      .catch((error: unknown) => toast.add({ title: refusedWords(error), type: 'error', priority: 'high' }))
      .finally(() => setPending(false))
  }

  return (
    <RolesView
      rolesStatus={rolesRead.status}
      roles={roles}
      role={role}
      onRoleChange={(next) => holders.onQueryChange({ filters: { role: next }, search: '' })}
      canChange={current !== undefined && changeable(current)}
      canEditPermissions={current !== undefined && canEditPermissions(current)}
      canManageRoles={canManageRoles}
      covered={current !== undefined && covers(current)}
      onDelete={() => setDeleting(true)}
      holdersStatus={holders.status}
      holders={holders.rows}
      total={holders.total}
      refreshing={holders.refreshing}
      query={query}
      onQueryChange={holders.onQueryChange}
      onRetryRoles={reloadRoles}
      onRetryHolders={reloadHolders}
      onGrant={openGrant}
      onRevoke={setRevoking}
      dialogs={
        <>
          <GrantRoleDialog
            open={granting}
            onOpenChange={setGranting}
            picker={{
              users: userSearch.users,
              status: userSearch.status,
              value: picked,
              onValueChange: (user) => (setPicked(user), setUserError(null)),
              onQueryChange: setUserQuery,
              isTaken: (user) => user.roles.includes(grantRoleCode),
            }}
            userError={userError}
            roles={grantable}
            role={grantRoleCode}
            onRoleChange={(code) => (setGrantRoleCode(code), setUserError(null))}
            formError={formError}
            pending={pending}
            onSubmit={submitGrant}
          />
          <RevokeRoleDialog
            open={revoking !== null}
            onOpenChange={(open) => !open && !pending && setRevoking(null)}
            name={revoking === null ? '' : (revoking.displayName ?? revoking.email)}
            role={nameOf(role)}
            pending={pending}
            onConfirm={confirmRevoke}
          />
          <DeleteRoleDialog
            open={deleting}
            onOpenChange={(open) => !open && !pending && setDeleting(false)}
            role={current?.name ?? ''}
            holders={current?.holderCount ?? 0}
            pending={pending}
            onConfirm={confirmDelete}
          />
        </>
      }
    />
  )
}
