import { useState } from 'react'

import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { errorCode } from '@/shared/errors/error-code'
import { useFrameTitle } from '@/shared/hooks/use-frame-title'
import { useOnlineStatus } from '@/shared/hooks/use-online-status'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'

import { renameOrganization, setOrgStatus, type AdminOrgStatus } from '../data/org-admin'
import { useOrganization } from '../hooks/use-organizations'
import { useOwnerRefusal } from '../hooks/use-owner-refusal'
import { SuspendOrgDialog } from '../ui/org-dialogs'
import { OrgOwnerDialog } from '../ui/org-owner-dialog'
import { OrgRenameDialog } from '../ui/org-rename-dialog'
import { OrganizationView, type OrgTab } from '../ui/organization-view'

import { useOrgOwnerForm } from './use-org-owner-form'

export function OrganizationScreen({ orgId }: { orgId: string }) {
  const t = useT()
  const toast = useToast()
  const online = useOnlineStatus()
  const refusal = useOwnerRefusal()
  const { state, reload } = useOrganization(orgId)
  const [tab, setTab] = useState<OrgTab>('members')
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [renaming, setRenaming] = useState(false)
  const owner = useOrgOwnerForm('transfer', orgId, reload)

  const org = state.status === 'ready' ? state.value : null
  useFrameTitle(org?.name)
  const status = state.status === 'error' ? (online ? 'error' : 'offline') : state.status === 'ready' && org === null ? 'notFound' : state.status

  const changeStatus = (next: AdminOrgStatus) => {
    const client = getSupabaseClient()
    if (client === null) return
    setBusy(true)
    setOrgStatus(client, orgId, next)
      .then(() => {
        toast.add({ title: t(next === 'suspended' ? 'admin.orgs.suspended' : 'admin.orgs.reopened'), type: 'success' })
        setAsking(false)
        reload()
      })
      .catch((error: unknown) => toast.add({ title: refusal(error).message, type: 'error', priority: 'high' }))
      .finally(() => setBusy(false))
  }

  const rename = (name: string) => {
    const client = getSupabaseClient()
    if (client === null) return
    setBusy(true)
    renameOrganization(client, orgId, name)
      .then(() => {
        toast.add({ title: t('admin.orgs.rename.done'), type: 'success' })
        setRenaming(false)
        reload()
      })
      .catch((error: unknown) => {
        const code = errorCode(error)
        toast.add({ title: t(code === '42501' ? 'admin.orgs.rename.forbidden' : code === '22023' ? 'admin.orgs.rename.invalid' : 'admin.users.failed'), type: 'error', priority: 'high' })
      })
      .finally(() => setBusy(false))
  }

  return (
    <OrganizationView
      status={status}
      org={org}
      tab={tab}
      onTabChange={setTab}
      busy={busy}
      onRetry={reload}
      onRename={() => setRenaming(true)}
      onTransfer={owner.open}
      onSuspend={() => setAsking(true)}
      onReopen={() => changeStatus('active')}
      dialogs={
        <>
          <OrgOwnerDialog {...owner.dialog} />
          {renaming && org !== null ? <OrgRenameDialog open currentName={org.name} pending={busy} onOpenChange={(open) => !busy && setRenaming(open)} onSubmit={rename} /> : null}
          <SuspendOrgDialog open={asking} onOpenChange={(open) => !busy && setAsking(open)} name={org?.name ?? ''} pending={busy} onConfirm={() => changeStatus('suspended')} />
        </>
      }
    />
  )
}
