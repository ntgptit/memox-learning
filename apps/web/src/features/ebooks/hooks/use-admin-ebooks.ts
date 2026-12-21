import { useCallback, useEffect, useState } from 'react'

import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'

import {
  listAdminEbooksCatalogue,
  upsertEbook,
  upsertEbookSeries,
  type UpsertBookInput,
  type UpsertSeriesInput,
} from '../data/ebook-admin-api'
import type { AdminEbooksCatalogueData } from '../domain/ebook-admin-models'

export interface UseAdminEbooksResult {
  status: 'loading' | 'ready' | 'error'
  data: AdminEbooksCatalogueData | null
  busy: boolean
  reload: () => void
  saveSeries: (input: UpsertSeriesInput) => Promise<boolean>
  saveBook: (input: UpsertBookInput) => Promise<boolean>
}

export function useAdminEbooks(): UseAdminEbooksResult {
  const t = useT()
  const toast = useToast()
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(() =>
    getSupabaseClient() === null ? 'error' : 'loading',
  )
  const [data, setData] = useState<AdminEbooksCatalogueData | null>(null)
  const [busy, setBusy] = useState(false)
  const [tick, setTick] = useState(0)

  const reload = useCallback(() => setTick((prev) => prev + 1), [])

  useEffect(() => {
    const client = getSupabaseClient()
    if (client === null) return
    let cancelled = false
    void listAdminEbooksCatalogue(client)
      .then((result) => {
        if (cancelled) return
        setData(result)
        setStatus('ready')
      })
      .catch(() => {
        if (!cancelled) setStatus('error')
      })
    return () => {
      cancelled = true
    }
  }, [tick])

  const saveSeries = useCallback(
    async (input: UpsertSeriesInput): Promise<boolean> => {
      const client = getSupabaseClient()
      if (client === null) return false
      setBusy(true)
      try {
        await upsertEbookSeries(client, input)
        toast.add({ title: t('ebooks.admin.saveSuccess'), type: 'success' })
        reload()
        return true
      } catch {
        toast.add({ title: t('ebooks.admin.saveError'), type: 'error', priority: 'high' })
        return false
      } finally {
        setBusy(false)
      }
    },
    [reload, t, toast],
  )

  const saveBook = useCallback(
    async (input: UpsertBookInput): Promise<boolean> => {
      const client = getSupabaseClient()
      if (client === null) return false
      setBusy(true)
      try {
        await upsertEbook(client, input)
        toast.add({ title: t('ebooks.admin.saveSuccess'), type: 'success' })
        reload()
        return true
      } catch {
        toast.add({ title: t('ebooks.admin.saveError'), type: 'error', priority: 'high' })
        return false
      } finally {
        setBusy(false)
      }
    },
    [reload, t, toast],
  )

  return { status, data, busy, reload, saveSeries, saveBook }
}
