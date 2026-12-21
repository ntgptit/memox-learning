import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { LiveSqliteTestDatabase } from '../../../../tests/live-sqlite-database'
import { localSchemaSql } from '../../../../tests/local-schema'
import { renderWithIntl } from '../../../../tests/render'
import { TestToasts } from '../../../../tests/toast'

import { ImportScreen } from './import-screen'

const OWNER = '00000000-0000-4000-8000-00000000000a'
const sqlite = vi.hoisted(() => ({ current: null as unknown }))

vi.mock('@/infrastructure/powersync/use-local-database', () => ({ useLocalDatabase: () => sqlite.current }))
vi.mock('@/features/auth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/auth')>()),
  useAuth: () => ({ state: { status: 'signedIn', session: { user: { id: OWNER } } } }),
}))

describe('ImportScreen on the local database (S19, SCR-C-IMPORT)', () => {
  let database: LiveSqliteTestDatabase
  const onImported = vi.fn()

  beforeEach(async () => {
    onImported.mockReset()
    database = new LiveSqliteTestDatabase(localSchemaSql())
    sqlite.current = database
    await database.execute("INSERT INTO languages (id, code, name) VALUES ('1', 'en', 'English'), ('2', 'vi', 'Vietnamese')")
    await database.execute("INSERT INTO srs_boxes (id, position, review_interval_ms, progress_percent) VALUES ('box-0', 0, 0, 0)")
  })

  const open = () =>
    renderWithIntl(
      <TestToasts>
        <ImportScreen onImported={onImported} />
      </TestToasts>,
    )

  async function paste(user: ReturnType<typeof userEvent.setup>, text: string) {
    await user.click(await screen.findByRole('tab', { name: 'Dán nội dung' }))
    await user.click(screen.getByLabelText('Nội dung dán'))
    await user.paste(text)
  }
  const next = (user: ReturnType<typeof userEvent.setup>) => user.click(screen.getByRole('button', { name: 'Tiếp' }))

  async function pickLanguage(user: ReturnType<typeof userEvent.setup>, field: RegExp, name: string) {
    await user.click(screen.getByRole('combobox', { name: field }))
    await user.click(await screen.findByRole('option', { name }))
  }

  const cardTexts = () => database.getAll<{ first: string; second: string }>(
      "SELECT f.text AS first, b.text AS second FROM cards c JOIN card_sides f ON f.card_id = c.id AND f.side = 'first' JOIN card_sides b ON b.card_id = c.id AND b.side = 'second' ORDER BY c.created_at, f.text",
    )

  it('imports pasted rows into one new deck, a card per row with both words (ACT-C-IMPORT-PASTE, -MAP, -NEXT, -IMPORT, ST-C-IMPORT-SUCCESS)', async () => {
    const user = userEvent.setup()
    open()
    await paste(user, 'word,meaning,note\napple,táo,quả\npear,,x\nplum,mận,quả')
    await next(user)
    await user.click(screen.getByRole('switch', { name: 'Dòng đầu là tiêu đề' }))
    expect(await screen.findByText('2 thẻ sẽ được nhập; bỏ 1 dòng thiếu từ ở một trong hai ngôn ngữ.')).toBeInTheDocument()
    await next(user)
    await user.type(screen.getByLabelText('Tên bộ thẻ mới'), 'Fruit')
    await pickLanguage(user, /Ngôn ngữ từ vựng/, 'Tiếng Anh')
    await pickLanguage(user, /Ngôn ngữ nghĩa/, 'Tiếng Việt')
    await user.click(screen.getByRole('button', { name: 'Nhập' }))
    await waitFor(() => expect(onImported).toHaveBeenCalledTimes(1))
    expect(await cardTexts()).toEqual([
      { first: 'apple', second: 'táo' },
      { first: 'plum', second: 'mận' },
    ])
    const decks = await database.getAll<{ id: string; first_name: string }>('SELECT id, first_name FROM decks')
    expect(decks).toEqual([{ id: onImported.mock.calls[0]![0], first_name: 'Fruit' }])
    expect(await screen.findByText('Đã nhập 2 thẻ vào Fruit.')).toBeInTheDocument()
  })

  it('maps another column to the back (ACT-C-IMPORT-MAP)', async () => {
    const user = userEvent.setup()
    open()
    await paste(user, 'apple,táo,quả táo\nplum,mận,quả mận')
    await next(user)
    await user.click(screen.getByRole('combobox', { name: 'Cột 3 là' }))
    await user.click(await screen.findByRole('option', { name: 'Mặt sau' }))
    expect(screen.getByRole('combobox', { name: 'Cột 2 là' })).toHaveTextContent('Bỏ qua')
    await next(user)
    await user.type(screen.getByLabelText('Tên bộ thẻ mới'), 'Fruit')
    await pickLanguage(user, /Ngôn ngữ từ vựng/, 'Tiếng Anh')
    await pickLanguage(user, /Ngôn ngữ nghĩa/, 'Tiếng Việt')
    await user.click(screen.getByRole('button', { name: 'Nhập' }))
    await waitFor(() => expect(onImported).toHaveBeenCalled())
    expect((await cardTexts()).map((card) => card.second)).toEqual(['quả táo', 'quả mận'])
  })

  it('says why the columns cannot go on when no row has both words (ST-C-IMPORT-READ-FAILED)', async () => {
    const user = userEvent.setup()
    open()
    await paste(user, 'apple\npear')
    await next(user)
    expect(await screen.findByRole('alert')).toHaveTextContent('Chọn cột cho cả hai mặt.')
    expect(screen.getByRole('button', { name: 'Tiếp' })).toBeDisabled()
  })

  it('asks for the name and the languages before importing (ST-C-IMPORT-VALIDATION)', async () => {
    const user = userEvent.setup()
    open()
    await paste(user, 'apple,táo')
    await next(user)
    await next(user)
    await user.click(screen.getByRole('button', { name: 'Nhập' }))
    expect(await screen.findByText('Đặt tên cho bộ thẻ mới.')).toBeInTheDocument()
    expect(screen.getByText('Chọn ngôn ngữ cho cả hai phía.')).toBeInTheDocument()
    expect(onImported).not.toHaveBeenCalled()
  })

  it('reads a picked file, names the deck after it and goes to the columns (ACT-C-IMPORT-PICK-FILE)', async () => {
    const user = userEvent.setup()
    open()
    await screen.findByRole('tab', { name: 'Tải tệp lên' })
    const input = document.querySelector('input[type="file"]') as HTMLInputElement
    fireEvent.change(input, { target: { files: [new File(['apple;táo\nplum;mận'], 'an-vat.csv', { type: 'text/csv' })] } })
    expect(await screen.findByText('2 dòng, 2 cột')).toBeInTheDocument()
    expect(screen.getByText('an-vat.csv')).toBeInTheDocument()
    await next(user)
    expect(screen.getByLabelText('Tên bộ thẻ mới')).toHaveValue('an-vat')
  })

  it('builds sub-decks from a hierarchy, under the root the sheet names (ST-C-IMPORT-HIERARCHY)', async () => {
    const user = userEvent.setup()
    open()
    await paste(user, '#Root\t#Gốc\n*A\t*Một\nword\tmeaning')
    await next(user)
    expect(screen.getByRole('switch', { name: /Excel có phân cấp/ })).toBeChecked()
    expect(screen.queryByRole('switch', { name: /Dòng đầu/ })).toBeNull()
    expect(screen.getByText(/1 bộ gốc · 1 bộ con · 1 thẻ/)).toBeInTheDocument()
    await next(user)
    expect(screen.getByLabelText('Tên bộ thẻ mới')).toHaveValue('Root')
    expect(screen.getByLabelText('Tên bộ thẻ mới')).toHaveAttribute('readonly')
    await pickLanguage(user, /Ngôn ngữ từ vựng/, 'Tiếng Anh')
    await pickLanguage(user, /Ngôn ngữ nghĩa/, 'Tiếng Việt')
    await user.click(screen.getByRole('button', { name: 'Nhập' }))
    await waitFor(() => expect(onImported).toHaveBeenCalled())
    expect((await database.getAll<{ first_name: string }>('SELECT first_name FROM decks ORDER BY first_name')).map((deck) => deck.first_name)).toEqual(['A', 'Root'])
  })

  it('names the broken row of a hierarchy (ST-C-IMPORT-HIERARCHY-ERROR)', async () => {
    const user = userEvent.setup()
    open()
    await paste(user, '**deep\t**sâu\nword\tmeaning')
    await next(user)
    expect(await screen.findByRole('alert')).toHaveTextContent('Dòng 1')
  })
})
