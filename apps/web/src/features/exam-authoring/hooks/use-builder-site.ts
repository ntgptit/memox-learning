import type { LinkProps } from '@tanstack/react-router'
import { createContext, use } from 'react'

import { usePermission } from '@/features/auth'

export type BuilderLink = Pick<LinkProps, 'to' | 'params' | 'search'>

export interface BuilderRoutes {
  exams: BuilderLink
  exam: (examId: string) => BuilderLink
  review: (examId: string, versionId?: string) => BuilderLink
  trials: (examId: string) => BuilderLink
  report: ((examId: string) => BuilderLink) | null
}

export interface BuilderPermits {
  publish: boolean
  delete: boolean
  viewReport: boolean
}

export const NO_BUILDER_PERMITS: BuilderPermits = { publish: false, delete: false, viewReport: false }

export interface BuilderSite {
  routes: BuilderRoutes
  permits: BuilderPermits
  mediaSpace: 'system' | 'personal'
  linksVocabulary: boolean
  ownSpace: boolean
}

export const ADMIN_BUILDER_ROUTES: BuilderRoutes = {
  exams: { to: '/admin/exams' },
  exam: (examId) => ({ to: '/admin/exams/$examId', params: { examId } }),
  review: (examId, versionId) => ({ to: '/admin/exams/$examId/review', params: { examId }, search: versionId === undefined ? {} : { version: versionId } }),
  trials: (examId) => ({ to: '/admin/exams/$examId/trials', params: { examId } }),
  report: (examId) => ({ to: '/admin/exams/$examId/report', params: { examId } }),
}

export const BuilderSiteContext = createContext<BuilderSite | null>(null)

export function useBuilderSite(): BuilderSite {
  const site = use(BuilderSiteContext)
  const publish = usePermission('exams.publish')
  const remove = usePermission('exams.delete')
  const viewReport = usePermission('exams.reports.view')
  return site ?? { routes: ADMIN_BUILDER_ROUTES, permits: { publish, delete: remove, viewReport }, mediaSpace: 'system', linksVocabulary: true, ownSpace: false }
}
