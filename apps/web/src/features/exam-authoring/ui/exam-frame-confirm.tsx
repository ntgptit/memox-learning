import { useT } from '@/shared/hooks/use-t'
import { ConfirmDialog } from '@/shared/ui'

export type FrameConfirmKind = 'activate' | 'retire' | 'delete'

export interface ExamFrameConfirmProps {
  asking: { kind: FrameConfirmKind; name: string; replaces: string | null } | null
  pending: boolean
  onClose: () => void
  onConfirm: () => void
}

export function ExamFrameConfirm({ asking, pending, onClose, onConfirm }: ExamFrameConfirmProps) {
  const t = useT()
  const kind = asking?.kind ?? 'activate'
  const name = asking?.name ?? ''
  const copy = {
    activate: {
      title: t('admin.exams.frames.activate.title'),
      description: asking?.replaces == null ? t('admin.exams.frames.activate.bodyFirst') : t('admin.exams.frames.activate.body', { name: asking.replaces }),
      confirm: t('admin.exams.frames.activate.confirm'),
    },
    retire: { title: t('admin.exams.frames.retire.title'), description: t('admin.exams.frames.retire.body', { name }), confirm: t('admin.exams.frames.retire.confirm') },
    delete: { title: t('admin.exams.frames.delete.title'), description: t('admin.exams.frames.delete.body', { name }), confirm: t('admin.exams.frames.delete.confirm') },
  }[kind]
  return (
    <ConfirmDialog
      open={asking !== null}
      onOpenChange={(next) => !pending && !next && onClose()}
      title={copy.title}
      description={copy.description}
      confirmLabel={copy.confirm}
      cancelLabel={t('common.cancel')}
      onConfirm={onConfirm}
      destructive={kind !== 'activate'}
      pending={pending}
    />
  )
}
