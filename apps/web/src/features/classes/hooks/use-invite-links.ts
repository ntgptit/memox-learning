import { useEffect, useState } from 'react'

import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useClipboard } from '@/shared/hooks/use-clipboard'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'
import { createLogger } from '@/shared/logging/logger'

import { ClassError } from '../data/class-rpc'
import { createInviteLink, inviteIsLive, inviteUrl, listInviteLinks, revokeInviteLink, type CreatedInviteLink, type InviteLink } from '../data/invite-rpc'

const log = createLogger('invite-links')

export const INVITE_DAYS = ['1', '7', '30'] as const
export const INVITE_LIMITS = ['none', '10', '30'] as const
export type InviteDays = (typeof INVITE_DAYS)[number]
export type InviteLimit = (typeof INVITE_LIMITS)[number]

type Read = { status: 'loading' } | { status: 'error' } | { status: 'ready'; links: InviteLink[]; readAt: Date }

export function useInviteLinks(classId: string | null) {
  const t = useT()
  const toast = useToast()
  const [read, setRead] = useState<Read>({ status: 'loading' })
  const [reloads, setReloads] = useState(0)
  const [days, setDays] = useState<InviteDays>('7')
  const [limit, setLimit] = useState<InviteLimit>('none')
  const [created, setCreated] = useState<CreatedInviteLink | null>(null)
  const clipboard = useClipboard()
  const [busy, setBusy] = useState(false)

  const [shownFor, setShownFor] = useState<string | null>(null)
  if (classId !== shownFor) {
    setShownFor(classId)
    if (classId !== null) {
      setRead({ status: 'loading' })
      setDays('7')
      setLimit('none')
      setCreated(null)
    }
  }

  useEffect(() => {
    const client = getSupabaseClient()
    if (classId === null || client === null) return
    let live = true
    listInviteLinks(client, classId).then(
      (list) => live && setRead({ status: 'ready', links: list, readAt: new Date() }),
      (error: unknown) => {
        log.warn('reading the invite links failed', error)
        if (live) setRead({ status: 'error' })
      },
    )
    return () => {
      live = false
    }
  }, [classId, reloads])

  const failed = (error: unknown) => {
    const kind = error instanceof ClassError ? error.kind : 'unknown'
    toast.add({ title: t(kind === 'archived' ? 'class.save.archived' : kind === 'not-allowed' ? 'class.save.notAllowed' : 'class.save.failed'), type: 'error', priority: 'high' })
  }

  const copy = async (link: CreatedInviteLink) => {
    const done = await clipboard.copy(inviteUrl(window.location.origin, link.token))
    toast.add({ title: t(done ? 'class.invite.copied' : 'class.detail.copyFailed'), type: done ? 'success' : 'error' })
  }

  const create = () => {
    const client = getSupabaseClient()
    if (client === null || classId === null) return
    setBusy(true)
    createInviteLink(client, classId, Number(days), limit === 'none' ? null : Number(limit))
      .then(async (link) => {
        setCreated(link)
        setReloads((count) => count + 1)
        await copy(link)
      }, failed)
      .finally(() => setBusy(false))
  }

  const revoke = (invite: InviteLink) => {
    const client = getSupabaseClient()
    if (client === null) return
    setBusy(true)
    revokeInviteLink(client, invite.id)
      .then(() => {
        if (created?.id === invite.id) setCreated(null)
        toast.add({ title: t('class.invite.revoked'), type: 'success' })
        setReloads((count) => count + 1)
      }, failed)
      .finally(() => setBusy(false))
  }

  return {
    status: read.status,
    links: read.status === 'ready' ? read.links.filter((invite) => inviteIsLive(invite, read.readAt)) : [],
    created: created === null ? null : { id: created.id, address: inviteUrl(window.location.host, created.token), copy: () => void copy(created) },
    copiedId: clipboard.isCopied && created !== null ? created.id : null,
    days,
    limit,
    busy,
    setDays,
    setLimit,
    create,
    revoke,
    retry: () => setReloads((count) => count + 1),
  }
}

export type InviteLinksState = ReturnType<typeof useInviteLinks>
