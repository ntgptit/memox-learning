import { EyeOffIcon, SendIcon, Trash2Icon } from 'lucide-react'
import type { ExamEditor } from '@/features/exam-authoring'
import { refOf } from '@/features/exam-authoring'
import { useT } from '@/shared/hooks/use-t'
import { ConfirmDialog } from '@/shared/ui'

export function AuthoringConfirm({ editor }: { editor: ExamEditor }) {
  const t = useT()
  const { confirmGroup, confirmQuestion, confirming } = editor
  const close = (open: boolean) => !open && !editor.busy && editor.closeConfirm()
  const after = (action: () => void) => () => {
    action()
    editor.closeConfirm()
  }
  return (
    <>
      <ConfirmDialog
        icon={<Trash2Icon />}
        open={confirmGroup !== null}
        onOpenChange={close}
        title={confirmGroup === null ? '' : t('admin.exams.author.group.deleteTitle', { group: refOf(editor.t, confirmGroup) })}
        description={t('admin.exams.author.group.deleteBody')}
        confirmLabel={t('admin.exams.author.group.delete')}
        cancelLabel={t('common.cancel')}
        onConfirm={after(editor.doDeleteGroup)}
        destructive
        pending={editor.busy}
      />
      <ConfirmDialog
        icon={<Trash2Icon />}
        open={confirmQuestion !== null}
        onOpenChange={close}
        title={confirmQuestion === null ? '' : t('admin.exams.author.question.deleteTitle', { number: confirmQuestion.number })}
        description={t('admin.exams.author.question.deleteBody')}
        confirmLabel={t('admin.exams.author.question.delete')}
        cancelLabel={t('common.cancel')}
        onConfirm={after(editor.doDeleteQuestion)}
        destructive
        pending={editor.busy}
      />
      <ConfirmDialog
        icon={<SendIcon />}
        open={confirming === 'publish'}
        onOpenChange={close}
        title={t('admin.exams.builder.publishTitle', { version: editor.next })}
        description={t('admin.exams.builder.publishBody')}
        confirmLabel={t('admin.exams.builder.publish', { version: editor.next })}
        cancelLabel={t('common.cancel')}
        onConfirm={after(editor.doPublish)}
        pending={editor.busy}
      />
      <ConfirmDialog
        icon={<Trash2Icon />}
        open={confirming === 'delete'}
        onOpenChange={close}
        title={t('admin.exams.builder.deleteTitle')}
        description={t(editor.personal ? 'admin.exams.builder.deleteBody' : 'admin.exams.trash.deleteBody')}
        confirmLabel={t('admin.exams.builder.delete')}
        cancelLabel={t('common.cancel')}
        onConfirm={after(editor.doDelete)}
        destructive
        pending={editor.busy}
      />
      <ConfirmDialog
        icon={<EyeOffIcon />}
        open={confirming === 'unpublish'}
        onOpenChange={close}
        title={t('admin.exams.builder.unpublishTitle')}
        description={t('admin.exams.builder.unpublishBody')}
        confirmLabel={t('admin.exams.builder.unpublish')}
        cancelLabel={t('common.cancel')}
        onConfirm={after(editor.doUnpublish)}
        destructive
        pending={editor.busy}
      />
    </>
  )
}
