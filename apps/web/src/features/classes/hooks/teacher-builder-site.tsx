import type { ReactNode } from 'react'

import { BuilderSiteContext, NO_BUILDER_PERMITS, type BuilderRoutes, type BuilderSite } from '@/features/exam-authoring'

const TEACHER_BUILDER_ROUTES: BuilderRoutes = {
  exams: { to: '/teach/exams' },
  exam: (examId) => ({ to: '/teach/exams/$examId', params: { examId } }),
  review: (examId, versionId) => ({ to: '/teach/exams/$examId/review', params: { examId }, search: versionId === undefined ? {} : { version: versionId } }),
  trials: (examId) => ({ to: '/teach/exams/$examId/trials', params: { examId } }),
  report: null,
}

const TEACHER_BUILDER_SITE: BuilderSite = { routes: TEACHER_BUILDER_ROUTES, permits: NO_BUILDER_PERMITS, mediaSpace: 'personal', linksVocabulary: false, ownSpace: true }

export function TeacherBuilderSite({ children }: { children: ReactNode }) {
  return <BuilderSiteContext value={TEACHER_BUILDER_SITE}>{children}</BuilderSiteContext>
}
