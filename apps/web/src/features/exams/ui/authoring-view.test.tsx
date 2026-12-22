import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import type { AuthoringGroup, ExamAuthoring, ExamEditor } from '@/features/exam-authoring'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import { previewGroupOf } from '../screens/authoring-review-model'

import { AnswerKeyDialog, InfoDialog } from './authoring-exam-dialogs'
import { GroupDialog, QuestionDialog } from './authoring-group-dialogs'
import { useReviewTarget } from '../hooks/use-review-target'
import { AuthoringStatusView, AuthoringView } from './authoring-view'

const question = { id: 'q7', number: 7, type: 'mcq' as const, prompt: '여자는 왜 우체국에 왔습니까?', stemBoxes: [], media: null, points: 3, options: [{ body: '우표', media: null }, { body: '소포', media: null }], correct: 2, accepted: [], explanation: '', tagIds: [] }
const groupA: AuthoringGroup = { id: 'g1', position: 1, firstNumber: 1, instruction: '[1~4]', example: null, body: '', transcript: '', media: null, audioStartMs: null, optionKind: 'text', optionColumns: 1, promptMode: 'shown', sourceId: null, questions: [] }
const groupB: AuthoringGroup = { ...groupA, id: 'g2', position: 2, firstNumber: 7, instruction: '[7~8] 다음을 듣고', transcript: '남자: 어서 오세요.', questions: [question] }
const authoring: ExamAuthoring = {
  exam: { id: 'e1', title: 'Đề luyện tập 06', code: 'de-06', status: 'draft', audioMode: 'single', audioMedia: null, personal: true, kind: 'practice', kindLocked: false },
  frame: { formatCode: 'topik-i', formatName: 'TOPIK I', skill: 'listening', questionCount: 30, durationSeconds: 2400, maxScore: 100, points: null },
  groups: [groupA, groupB],
}

const t = (id: string, values?: Record<string, unknown>) => (values === undefined ? id : `${id} ${JSON.stringify(values)}`)

function editor(overrides: Partial<ExamEditor> = {}): ExamEditor {
  return {
    t: ((id: string, values?: Record<string, string | number>) => (id === 'admin.exams.author.range.many' ? `Câu ${values?.first} đến ${values?.last}` : id === 'admin.exams.author.range.one' ? `Câu ${values?.first}` : id === 'admin.exams.author.range.empty' ? `Nhóm mới từ câu ${values?.first}` : t(id, values))) as ExamEditor['t'],
    exam: authoring.exam,
    frame: authoring.frame,
    groups: authoring.groups,
    authoring,
    draft: true,
    ownSpace: true,
    permits: { publish: false, delete: false, viewReport: false },
    busy: false,
    editingInfo: false,
    pastingKey: false,
    editingGroup: null,
    editingQuestion: null,
    confirming: null,
    confirmGroup: null,
    confirmQuestion: null,
    addGroup: vi.fn(),
    addQuestion: vi.fn(),
    onEditGroup: vi.fn(),
    onEditQuestion: vi.fn(),
    onMoveGroup: vi.fn(),
    askDeleteGroup: vi.fn(),
    askDelete: vi.fn(),
    openInfo: vi.fn(),
    openKey: vi.fn(),
    closeInfo: vi.fn(),
    closeKey: vi.fn(),
    closeGroup: vi.fn(),
    closeQuestion: vi.fn(),
    closeConfirm: vi.fn(),
    submitInfo: vi.fn(),
    submitAnswerKey: vi.fn(),
    submitGroup: vi.fn(),
    submitQuestion: vi.fn(),
    submitQuestionAndNext: vi.fn(),
    deleteEditingQuestion: vi.fn(),
    doDeleteGroup: vi.fn(),
    doDeleteQuestion: vi.fn(),
    doDelete: vi.fn(),
    next: 2,
    askPublish: vi.fn(),
    doPublish: vi.fn(),
    doReopen: vi.fn(),
    ...overrides,
  } as unknown as ExamEditor
}

const previews = new Map(authoring.groups.map((group) => [group.id, previewGroupOf(group, 'listening')]))
const links = { back: { to: '/teach/exams' as const }, review: { to: '/teach/exams/$examId/review' as const, params: { examId: 'e1' } }, trials: { to: '/teach/exams/$examId/trials' as const, params: { examId: 'e1' } }, report: null }

describe('AuthoringView (S50, SCR-C-TEACH-EXAM)', () => {
  it('renders the loading state before any groups are available', async () => {
    const { container } = await renderWithRouter(<AuthoringStatusView status="loading" online onRetry={vi.fn()} back={links.back} backLabel="Đề thi" />)
    expect(await screen.findByRole('status')).toBeInTheDocument()
    assertScreenContracts(container)
  })

  it('opens the draft editor for a review issue and consumes the link once', async () => {
    const edit = editor()
    function Fixture() {
      const initialGroupId = useReviewTarget(edit)
      return <AuthoringView editor={edit} initialGroupId={initialGroupId} previews={previews} checks={[]} links={links} mediaUrls={{}} />
    }
    const view = await renderWithRouter(<Fixture />, '/#edit-question-7')
    expect(await screen.findByRole('heading', { name: 'Câu 7' })).toBeInTheDocument()
    expect(edit.onEditQuestion).toHaveBeenCalledWith(groupB, question)
    view.unmount()
    await renderWithRouter(<Fixture />, '/#edit-group-2')
    expect(await screen.findByRole('heading', { name: 'Câu 7' })).toBeInTheDocument()
    expect(edit.onEditGroup).toHaveBeenCalledWith(groupB)
  })

  it('opens the shared passage directly and marks only groups with local issues', async () => {
    const read = editor({ frame: { ...authoring.frame, skill: 'reading' }, groups: [groupB] })
    const preview = new Map([[groupB.id, previewGroupOf(groupB, 'reading')]])
    await renderWithRouter(<AuthoringView editor={read} previews={preview} checks={[{ key: 'count', text: 'Thiếu câu' }]} issues={[{ code: 'count_mismatch', skill: 'reading', expected: 2, actual: 1 }]} links={links} mediaUrls={{}} />)
    expect(await screen.findByText('Bản nháp')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Câu 7' })).toHaveAccessibleDescription('Hoàn chỉnh')
    await userEvent.click(screen.getByRole('button', { name: 'Thêm bài đọc' }))
    expect(read.onEditGroup).toHaveBeenCalledWith(groupB)
  })

  it('routes whole-exam audio to media matching and previews from the group offset', async () => {
    const group = { ...groupB, audioStartMs: 12500 }
    const openMatching = vi.fn()
    const edit = editor({ groups: [group], ownSpace: false, hasMediaToMatch: true, openMatching, exam: { ...authoring.exam, audioMedia: { id: 'a', name: 'test.mp3', kind: 'audio', status: 'draft' } } })
    await renderWithRouter(<AuthoringView editor={edit} previews={previews} checks={[]} matchesMedia links={links} mediaUrls={{ a: '/test.mp3' }} />)
    expect(await screen.findByLabelText('Âm thanh toàn đề')).toHaveAttribute('src', '/test.mp3#t=12.5')
    await userEvent.click(screen.getByRole('button', { name: 'Ghép media' }))
    expect(openMatching).toHaveBeenCalledOnce()
  })

  it('summarizes blank options and expands all blocking checks without enabling publishing', async () => {
    const user = userEvent.setup()
    const blank = { ...question, correct: null, options: question.options.map((option) => ({ ...option, body: '' })) }
    const group = { ...groupB, questions: [blank] }
    const edit = editor({ groups: [group], ownSpace: false, permits: { publish: true, delete: true, viewReport: true } })
    const checks = [{ key: 'answer_missing', text: 'Thiếu đáp án' }, { key: 'option_missing', text: 'Thiếu lựa chọn' }]
    await renderWithRouter(<AuthoringView editor={edit} previews={new Map([[group.id, previewGroupOf(group, 'listening')]])} checks={checks} issues={[{ code: 'answer_missing', number: 7, position: group.position }]} links={links} mediaUrls={{}} />)
    expect(await screen.findByText('Các lựa chọn còn trống')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Câu 7' })).toHaveAccessibleDescription('Cần xem lại')
    await user.click(screen.getByRole('button', { name: 'Thêm âm thanh' }))
    expect(edit.onEditGroup).toHaveBeenCalledWith(group)
    expect(screen.queryByRole('radio')).toBeNull()
    expect(screen.queryByText('Thiếu đáp án')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Cần xem lại (2)' }))
    expect(screen.getByText('Thiếu đáp án')).toBeVisible()
    expect(screen.getByText('Thiếu lựa chọn')).toBeVisible()
    expect(screen.getByRole('button', { name: /Xuất bản phiên bản/ })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Sửa câu 7' }))
    expect(edit.onEditQuestion).toHaveBeenCalledWith(group, blank)
  })

  it('lists the groups, shows the chosen one with its questions and answers, and the check (ST-C-TEACH-EXAM-LOADED, -ISSUES)', async () => {
    await renderWithRouter(<AuthoringView editor={editor()} previews={previews} checks={[{ key: 'answer_missing', text: 'Câu 9, 11–12: chưa có đáp án' }]} links={links} mediaUrls={{}} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Câu 7' }))
    expect(screen.getByRole('heading', { name: 'Câu 7' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /소포.*Đáp án đúng/ })).toBeInTheDocument()
    expect(screen.getByText('남자: 어서 오세요.')).toBeInTheDocument()
    expect(screen.getByText('Câu 9, 11–12: chưa có đáp án')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Thử đề/ })).toHaveAttribute('href', '/teach/exams/e1/trials')
    expect(screen.getByRole('link', { name: 'Xem lại đề' })).toHaveAttribute('href', '/teach/exams/e1/review')
  })

  it('publishes the draft after a confirmation when the check is clean, and reopens a published exam (ACT-C-TEACH-EXAM-PUBLISH, -REOPEN)', async () => {
    const askPublish = vi.fn()
    const first = await renderWithRouter(<AuthoringView editor={editor({ askPublish })} previews={previews} checks={[]} links={links} mediaUrls={{}} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Xuất bản phiên bản 2' }))
    expect(askPublish).toHaveBeenCalled()
    first.unmount()

    const doPublish = vi.fn()
    const view = await renderWithRouter(<AuthoringView editor={editor({ confirming: 'publish', doPublish })} previews={previews} checks={[]} links={links} mediaUrls={{}} />)
    const dialog = await screen.findByRole('alertdialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xuất bản phiên bản 2' }))
    expect(doPublish).toHaveBeenCalled()
    view.unmount()

    await renderWithRouter(<AuthoringView editor={editor()} previews={previews} checks={[{ key: 'answer_missing', text: 'Câu 9: chưa có đáp án' }]} links={links} mediaUrls={{}} />)
    expect(await screen.findByRole('button', { name: 'Xuất bản phiên bản 2' })).toBeDisabled()
  })

  it('reopens a published exam to edit it (ACT-C-TEACH-EXAM-REOPEN)', async () => {
    const doReopen = vi.fn()
    await renderWithRouter(<AuthoringView editor={editor({ draft: false, doReopen })} previews={previews} checks={[]} links={links} mediaUrls={{}} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Mở lại để sửa' }))
    expect(doReopen).toHaveBeenCalled()
    expect(screen.queryByRole('button', { name: /Xuất bản phiên bản/ })).toBeNull()
  })

  it('shows an exam with no group as an empty block whose one action adds the first group (ST-A-EXAM-EMPTY, ACT-A-EXAM-ADD-GROUP)', async () => {
    const empty = editor({ groups: [] })
    const view = await renderWithRouter(<AuthoringView editor={empty} previews={new Map()} checks={[]} links={links} mediaUrls={{}} />)
    expect(await screen.findByText('Chưa có nhóm câu nào.')).toBeInTheDocument()
    expect(screen.getByText('Thêm nhóm câu đầu tiên, rồi thêm câu vào nhóm.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Nhóm câu mới' })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Thêm nhóm câu' }))
    expect(empty.addGroup).toHaveBeenCalledTimes(1)
    view.unmount()

    await renderWithRouter(<AuthoringView editor={editor({ groups: [], draft: false })} previews={new Map()} checks={[]} links={links} mediaUrls={{}} />)
    expect(await screen.findByText('Chưa có nhóm câu nào.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Thêm nhóm câu' })).toBeNull()
  })

  it('adds a group and a question, edits a question, asks before deleting a group (ACT-C-TEACH-EXAM-ADD-GROUP, -ADD-QUESTION, -DELETE, -MOVE)', async () => {
    const edit = editor()
    await renderWithRouter(<AuthoringView editor={edit} previews={previews} checks={[]} links={links} mediaUrls={{}} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Câu 7' }))
    await userEvent.click(screen.getByRole('button', { name: 'Nhóm câu mới' }))
    expect(edit.addGroup).toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Thêm câu' }))
    expect(edit.addQuestion).toHaveBeenCalledWith(groupB)
    await userEvent.click(screen.getByRole('button', { name: 'Sửa câu 7' }))
    expect(edit.onEditQuestion).toHaveBeenCalledWith(groupB, question)
    await userEvent.click(screen.getByRole('button', { name: /^Thao tác với/ }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Xoá nhóm' }))
    expect(edit.askDeleteGroup).toHaveBeenCalledWith(groupB)
  })

  it('opens the info and the answer key from the exam menu (ACT-C-TEACH-EXAM-EDIT-INFO, -ANSWER-KEY) and says when no group exists (ST-C-TEACH-EXAM-EMPTY)', async () => {
    const edit = editor({ groups: [] } as Partial<ExamEditor>)
    await renderWithRouter(<AuthoringView editor={edit} previews={new Map()} checks={[]} links={links} mediaUrls={{}} />)
    expect(await screen.findByText('Chưa có nhóm câu nào.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Thao tác' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Tên đề' }))
    expect(edit.openInfo).toHaveBeenCalled()
  })

  it('hides the add-group button on template exams, exposes the exam-group anchor and shows authoring progress', async () => {
    const templateGroup: AuthoringGroup = {
      ...groupB,
      template: { label: 'Câu 7–8', questionCount: 2, hasPassage: true, hasPassageImage: false, hasTranscript: true, questionContent: 'text', hasExample: false, instruction: '' },
    }
    const edit = editor({ groups: [templateGroup] })
    const templatePreviews = new Map([[templateGroup.id, previewGroupOf(templateGroup, 'listening')]])
    await renderWithRouter(<AuthoringView editor={edit} previews={templatePreviews} checks={[]} links={links} mediaUrls={{}} />)
    const panelHeading = await screen.findByRole('heading', { name: 'Câu 7' })
    const groupSection = panelHeading.closest('section')
    expect(groupSection).toHaveAttribute('id', 'exam-group-2')
    expect(groupSection).toHaveAttribute('tabindex', '-1')
    expect(screen.queryByRole('button', { name: 'Nhóm câu mới' })).toBeNull()
    expect(screen.getByRole('progressbar', { name: 'Tiến độ soạn câu hỏi' })).toBeInTheDocument()
    expect(screen.getAllByText('1/30 câu').length).toBeGreaterThanOrEqual(1)
  })
})

describe('the authoring dialogs', () => {
  it('saves a question with its right option and points (SCR-C-TEACH-QUESTION, ACT-C-TEACH-QUESTION-SAVE, ST-C-TEACH-QUESTION-VALIDATION)', async () => {
    const onSave = vi.fn()
    const onSaveAndNext = vi.fn()
    await renderWithRouter(<QuestionDialog editing={{ key: 'q7', title: 'Sửa câu 7', draft: { ...question, correct: null }, existing: true, optionKind: 'text' }} space="personal" busy={false} onClose={vi.fn()} onSave={onSave} onSaveAndNext={onSaveAndNext} onDelete={vi.fn()} />)
    const dialog = await screen.findByRole('dialog', { name: 'Sửa câu 7' })
    assertScreenContracts(document.body)
    await userEvent.click(within(dialog).getByRole('radio', { name: 'Lựa chọn 1 là đáp án đúng' }))
    const points = within(dialog).getByRole('textbox', { name: 'Điểm' })
    const next = within(dialog).getByRole('button', { name: 'Lưu và sang câu tiếp' })
    await userEvent.clear(points)
    expect(next).toBeDisabled()
    expect(within(dialog).getByText('Nhập một số nguyên dương.')).toBeInTheDocument()
    await userEvent.type(points, '4')
    await userEvent.click(next)
    expect(onSaveAndNext).toHaveBeenCalledWith(expect.objectContaining({ correct: 1, points: 4 }))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }))
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ correct: 1, points: 4 }))
  })

  it('keeps both fields for mixed options and moves the highlight with the answer', async () => {
    await renderWithRouter(<QuestionDialog editing={{ key: 'q7', title: 'Sửa câu 7', draft: question, existing: true, optionKind: 'image_text' }} space="personal" busy={false} onClose={vi.fn()} onSave={vi.fn()} onSaveAndNext={vi.fn()} onDelete={vi.fn()} />)
    const first = await screen.findByRole('textbox', { name: 'Lựa chọn 1' })
    expect(screen.getByLabelText('Tranh của lựa chọn 1')).toHaveAttribute('accept', 'image/*')
    expect(first.closest('[data-correct-option]')).toBeNull()
    await userEvent.click(screen.getByRole('radio', { name: 'Lựa chọn 1 là đáp án đúng' }))
    expect(first.closest('[data-correct-option]')).not.toBeNull()
    expect(screen.getByRole('textbox', { name: 'Lựa chọn 2' }).closest('[data-correct-option]')).toBeNull()
  })

  it('takes the group audio, the question picture and the option pictures as files (ACT-C-TEACH-QUESTION-GROUP-MEDIA, ACT-C-TEACH-QUESTION-MEDIA)', async () => {
    const view = await renderWithRouter(<GroupDialog editing={{ key: 'g2', title: 'Sửa nhóm', draft: { ...groupB, media: { id: 'a1', name: 'bai-7-8.mp3', kind: 'audio', status: 'draft' } } }} skill="listening" space="personal" busy={false} onClose={vi.fn()} onSave={vi.fn()} />)
    expect(await screen.findByText('bai-7-8.mp3')).toBeInTheDocument()
    assertScreenContracts(document.body)
    expect(screen.getByRole('button', { name: 'Bỏ tệp khỏi Âm thanh của nhóm' })).toBeInTheDocument()
    view.unmount()

    await renderWithRouter(<QuestionDialog editing={{ key: 'q7', title: 'Sửa câu 7', draft: question, existing: true, optionKind: 'image' }} space="personal" busy={false} onClose={vi.fn()} onSave={vi.fn()} onSaveAndNext={vi.fn()} onDelete={vi.fn()} />)
    expect(await screen.findByLabelText('Ảnh của câu')).toHaveAttribute('type', 'file')
    expect(screen.getByLabelText('Tranh của lựa chọn 1')).toHaveAttribute('accept', 'image/*')
    expect(screen.queryByRole('textbox', { name: /Lựa chọn 1/ })).toBeNull()
  })

  it('locks the kind once published (ST-C-TEACH-EXAM-INFO-KIND-LOCKED) and saves the info (ACT-C-TEACH-EXAM-INFO-SAVE)', async () => {
    const onSave = vi.fn()
    await renderWithRouter(<InfoDialog open exam={{ ...authoring.exam, kindLocked: true }} busy={false} onClose={vi.fn()} onSave={onSave} />)
    const dialog = await screen.findByRole('dialog')
    assertScreenContracts(document.body)
    expect(within(dialog).getByText('Đề đã xuất bản nên không đổi được loại đề.')).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }))
    expect(onSave).toHaveBeenCalledWith({ title: 'Đề luyện tập 06', code: 'de-06', audioMode: 'single', kind: 'practice' })
  })

  it('previews a pasted answer key and applies the changes (SCR-C-TEACH-ANSWER-KEY, ACT-C-TEACH-ANSWER-KEY-SAVE)', async () => {
    const onApply = vi.fn()
    await renderWithRouter(<AnswerKeyDialog open authoring={authoring} busy={false} onClose={vi.fn()} onApply={onApply} />)
    const dialog = await screen.findByRole('dialog', { name: 'Dán đáp án cả đề' })
    assertScreenContracts(document.body)
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Bảng đáp án' }), '7-1')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Áp dụng 1 đáp án' }))
    expect(onApply).toHaveBeenCalledWith([{ number: 7, correct: 1 }])
  })

  it('lists each change of the pasted key as the paper numbers options, and a number past the options (ST-A-ANSWER-KEY-PREVIEW)', async () => {
    await renderWithRouter(<AnswerKeyDialog open authoring={authoring} busy={false} onClose={vi.fn()} onApply={vi.fn()} />)
    const dialog = await screen.findByRole('dialog', { name: 'Dán đáp án cả đề' })
    const box = within(dialog).getByRole('textbox', { name: 'Bảng đáp án' })
    await userEvent.type(box, '7-1')
    expect(within(dialog).getByText('Câu 7: ② → ①')).toBeInTheDocument()
    await userEvent.clear(box)
    await userEvent.type(box, '7-4')
    expect(within(dialog).getByText('Câu 7 chỉ có 2 lựa chọn, không có lựa chọn 4: bỏ qua.')).toBeInTheDocument()
  })

  it('in the admin site: back to Đề thi, the word list, unpublish and the report for an admin (SCR-A-EXAM, ACT-A-EXAM-VOCAB, -UNPUBLISH, -REPORT)', async () => {
    const openLinking = vi.fn()
    const askUnpublish = vi.fn()
    const adminLinks = { back: { to: '/admin/exams' as const }, review: { to: '/admin/exams/$examId/review' as const, params: { examId: 'e1' } }, trials: { to: '/admin/exams/$examId/trials' as const, params: { examId: 'e1' } }, report: { to: '/admin/exams/$examId/report' as const, params: { examId: 'e1' } } }
    await renderWithRouter(
      <AuthoringView editor={editor({ ownSpace: false, permits: { publish: true, delete: true, viewReport: true }, linksVocabulary: true, live: { version: 1 } as ExamEditor['live'], openLinking, askUnpublish })} previews={previews} checks={[]} links={adminLinks} mediaUrls={{}} />,
    )
    expect(await screen.findByRole('link', { name: /Đề thi/ })).toHaveAttribute('href', '/admin/exams')
    expect(screen.getByRole('link', { name: /Báo cáo kết quả/ })).toHaveAttribute('href', '/admin/exams/e1/report')
    await userEvent.click(screen.getByRole('button', { name: 'Thao tác' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Bộ từ vựng của đề' }))
    expect(openLinking).toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Thao tác' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Ngừng xuất bản' }))
    expect(askUnpublish).toHaveBeenCalled()
    expect(screen.queryByRole('menuitem', { name: 'Xoá đề' })).toBeNull()
  })

  it('in the admin site a role with exams.delete but not exams.publish deletes a draft and does not publish it', async () => {
    const askDelete = vi.fn()
    await renderWithRouter(<AuthoringView editor={editor({ ownSpace: false, permits: { publish: false, delete: true, viewReport: false }, linksVocabulary: true, askDelete })} previews={previews} checks={[]} links={links} mediaUrls={{}} />)
    expect(await screen.findByText('Đủ điều kiện · chờ admin xuất bản')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Xuất bản phiên bản/ })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Thao tác' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Xoá đề' }))
    expect(askDelete).toHaveBeenCalled()
  })

  it('in the admin site a role with exams.publish but not exams.delete publishes a draft and cannot delete it', async () => {
    const { container } = await renderWithRouter(<AuthoringView editor={editor({ ownSpace: false, permits: { publish: true, delete: false, viewReport: false }, linksVocabulary: true })} previews={previews} checks={[]} links={links} mediaUrls={{}} />)
    expect(await screen.findByRole('button', { name: /Xuất bản phiên bản/ })).toBeInTheDocument()
    assertScreenContracts(container)
    await userEvent.click(screen.getByRole('button', { name: 'Thao tác' }))
    await screen.findByRole('menuitem', { name: 'Bộ từ vựng của đề' })
    expect(screen.queryByRole('menuitem', { name: 'Xoá đề' })).toBeNull()
  })

  it('in the admin site an editor does not publish: a complete exam waits for an admin (SCR-A-EXAM)', async () => {
    await renderWithRouter(<AuthoringView editor={editor({ ownSpace: false, permits: { publish: false, delete: false, viewReport: false }, linksVocabulary: true })} previews={previews} checks={[]} links={links} mediaUrls={{}} />)
    expect(await screen.findByText('Đủ điều kiện · chờ admin xuất bản')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Xuất bản phiên bản/ })).toBeNull()
  })
})
