import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'

import { useMyPermissions, usePermission } from '@/features/auth'
import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useServerRead } from '@/infrastructure/supabase/use-server-read'
import { errorCode } from '@/shared/errors/error-code'
import { useFrameTitle } from '@/shared/hooks/use-frame-title'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'

import { listRoles, saveRole, type AdminRole } from '../data/role-admin'
import { assignablePermissions, coversPermissions } from '../domain/role-cover'
import type { RoleDraft } from '../domain/role-form'
import { canEditPermissions } from '../domain/role-permissions'
import { RoleFormView, type RoleFormBlock, type RoleFormFailure, type RoleFormStatus } from '../ui/role-form-view'
import { useRoleName } from '../ui/use-role-name'

const EMPTY_DRAFT: RoleDraft = { name: '', description: '', permissions: [] }

function blockOf(code: string | null, role: AdminRole | undefined, mine: readonly string[], canManage: boolean): RoleFormBlock | null {
  if (!canManage) return 'forbidden'
  if (code === null) return null
  if (role === undefined) return 'notFound'
  if (!canEditPermissions(role)) return 'system'
  return coversPermissions(mine, role.permissions) ? null : 'notCovered'
}

function failureOf(error: unknown): RoleFormFailure {
  const code = errorCode(error)
  return code === '23505' ? 'nameTaken' : code === '42501' ? 'forbidden' : 'failed'
}

export function RoleFormScreen({ code }: { code: string | null }) {
  const t = useT()
  const toast = useToast()
  const navigate = useNavigate()
  const roleName = useRoleName()
  const canManage = usePermission('roles.manage')
  const mine = useMyPermissions()
  const { state: rolesRead, reload } = useServerRead(listRoles, 'the roles')
  const [pending, setPending] = useState(false)
  const [failure, setFailure] = useState<RoleFormFailure | null>(null)

  const myPermissions = mine.status === 'ready' ? mine.permissions : []
  const role = rolesRead.status === 'ready' && code !== null ? rolesRead.value.find((entry) => entry.code === code) : undefined
  const shownName = role === undefined ? '' : roleName(role, role.code)
  useFrameTitle(role === undefined ? undefined : shownName)
  const status: RoleFormStatus = mine.status === 'loading' || rolesRead.status === 'loading' ? 'loading' : rolesRead.status === 'error' ? 'error' : 'ready'
  const block = status === 'ready' ? blockOf(code, role, myPermissions, canManage) : null

  const submit = (draft: RoleDraft) => {
    const client = getSupabaseClient()
    if (client === null) return
    setPending(true)
    setFailure(null)
    const clean = { name: draft.name.trim(), description: draft.description.trim(), permissions: draft.permissions }
    saveRole(client, code, clean)
      .then((saved) => {
        toast.add({ title: t('admin.roles.form.saved', { role: role?.isSystem === true ? shownName : clean.name }), type: 'success' })
        return navigate({ to: '/admin/roles', search: { role: saved } })
      })
      .catch((error: unknown) => setFailure(failureOf(error)))
      .finally(() => setPending(false))
  }

  return (
    <RoleFormView
      key={role?.code ?? 'new'}
      mode={code === null ? 'create' : 'edit'}
      status={status}
      block={block}
      roleName={shownName}
      system={role?.isSystem === true ? role.code : null}
      initial={role === undefined ? EMPTY_DRAFT : { name: role.name, description: role.description, permissions: role.permissions }}
      groups={assignablePermissions(myPermissions)}
      pending={pending}
      failure={failure}
      onEdit={() => setFailure(null)}
      onSubmit={submit}
      onRetry={reload}
    />
  )
}
