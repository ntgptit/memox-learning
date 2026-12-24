import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BookOpenIcon, LayersIcon, MoonIcon } from 'lucide-react'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'

import { CommandPalette, CommandPaletteTrigger, type CommandPaletteGroup } from './command-palette'

const HINTS = { navigate: 'Di chuyển', select: 'Mở', close: 'Đóng' }

function PaletteHarness({
  initialOpen = true,
  groups,
  onSelectLog,
}: {
  initialOpen?: boolean
  groups: (query: string) => readonly CommandPaletteGroup[]
  onSelectLog?: (id: string) => void
}) {
  const [open, setOpen] = useState(initialOpen)
  const [query, setQuery] = useState('')
  const resolved = groups(query).map((group) => ({
    ...group,
    items: group.items.map((item) => ({
      ...item,
      onSelect: () => {
        item.onSelect()
        onSelectLog?.(item.id)
      },
    })),
  }))
  return (
    <>
      <CommandPaletteTrigger label="Tìm thẻ…" shortcut="Ctrl K" onClick={() => setOpen(true)} />
      <CommandPalette
        open={open}
        onOpenChange={setOpen}
        query={query}
        onQueryChange={setQuery}
        title="Bảng lệnh nhanh"
        description="Tìm nhanh"
        placeholder="Gõ để tìm…"
        emptyLabel="Không tìm thấy kết quả phù hợp"
        closeLabel="Đóng"
        clearLabel="Xoá từ khoá"
        hints={HINTS}
        groups={resolved}
      />
    </>
  )
}

function makeGroups(query: string): CommandPaletteGroup[] {
  const all: CommandPaletteGroup[] = [
    {
      id: 'decks',
      label: 'Bộ thẻ',
      items: [
        { id: 'd1', label: 'Món ăn Hàn Quốc', subtitle: '12 thẻ', tone: 'vocab', icon: LayersIcon, onSelect: () => {} },
        { id: 'd2', label: 'Giao thông', tone: 'vocab', icon: LayersIcon, onSelect: () => {} },
      ],
    },
    {
      id: 'actions',
      label: 'Hành động nhanh',
      items: [
        { id: 'a1', label: 'Đổi sang chế độ tối', tone: 'secondary', icon: MoonIcon, onSelect: () => {} },
        { id: 'a2', label: 'Đọc truyện mới', tone: 'story', icon: BookOpenIcon, onSelect: () => {} },
      ],
    },
  ]
  const q = query.trim().toLowerCase()
  if (q === '') return all
  return all.map((group) => ({
    ...group,
    items: group.items.filter((item) => item.label.toLowerCase().includes(q)),
  }))
}

describe('CommandPalette', () => {
  it('drops the shortcut hint from the search box at the large text size so its words stay whole', () => {
    renderWithIntl(<CommandPaletteTrigger label="Tìm thẻ…" shortcut="Ctrl K" onClick={() => undefined} />)
    expect(screen.getByText('Ctrl K')).toHaveClass('large-type:hidden')
  })

  it('opens from the trigger button and exposes dialog, combobox, listbox and option roles', async () => {
    const user = userEvent.setup()
    renderWithIntl(<PaletteHarness initialOpen={false} groups={makeGroups} />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Tìm thẻ/ }))
    const dialog = await screen.findByRole('dialog', { name: 'Bảng lệnh nhanh' })
    expect(dialog).toBeInTheDocument()

    const combobox = screen.getByRole('combobox', { name: 'Bảng lệnh nhanh' })
    const listbox = screen.getByRole('listbox', { name: 'Bảng lệnh nhanh' })
    expect(combobox).toHaveAttribute('aria-controls', listbox.id)
    expect(combobox).toHaveAttribute('aria-expanded', 'true')

    const options = screen.getAllByRole('option')
    expect(options).toHaveLength(4)
    expect(options[0]).toHaveAttribute('aria-selected', 'true')
    expect(combobox).toHaveAttribute('aria-activedescendant', options[0]?.id)
  })

  it('filters options, navigates with arrow keys, and runs the selected option on Enter', async () => {
    const user = userEvent.setup()
    const selected = vi.fn()
    renderWithIntl(<PaletteHarness groups={makeGroups} onSelectLog={selected} />)

    const combobox = await screen.findByRole('combobox', { name: 'Bảng lệnh nhanh' })
    await user.click(combobox)
    await user.keyboard('{ArrowDown}')
    expect(screen.getAllByRole('option')[1]).toHaveAttribute('aria-selected', 'true')

    await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}')
    expect(screen.getAllByRole('option')[0]).toHaveAttribute('aria-selected', 'true')

    await user.keyboard('{ArrowUp}')
    expect(screen.getAllByRole('option')[3]).toHaveAttribute('aria-selected', 'true')

    await user.keyboard('{Enter}')
    expect(selected).toHaveBeenCalledWith('a2')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('filters by query, shows empty state when nothing matches, and clears query', async () => {
    const user = userEvent.setup()
    renderWithIntl(<PaletteHarness groups={makeGroups} />)

    const combobox = await screen.findByRole('combobox', { name: 'Bảng lệnh nhanh' })
    await user.type(combobox, 'chế độ tối')
    expect(screen.getAllByRole('option')).toHaveLength(1)
    expect(screen.getByRole('option', { name: /Đổi sang chế độ tối/ })).toHaveAttribute('aria-selected', 'true')

    await user.clear(combobox)
    await user.type(combobox, 'khong-ton-tai')
    expect(screen.queryAllByRole('option')).toHaveLength(0)
    expect(screen.getByRole('status')).toHaveTextContent('Không tìm thấy kết quả phù hợp')

    await user.click(screen.getByRole('button', { name: 'Xoá từ khoá' }))
    expect(combobox).toHaveValue('')
    expect(screen.getAllByRole('option')).toHaveLength(4)
  })

  it('closes on Escape without executing any option and restores focus to the opener', async () => {
    const user = userEvent.setup()
    const selected = vi.fn()
    renderWithIntl(<PaletteHarness initialOpen={false} groups={makeGroups} onSelectLog={selected} />)

    const trigger = screen.getByRole('button', { name: 'Tìm thẻ…' })
    await user.click(trigger)
    await screen.findByRole('dialog', { name: 'Bảng lệnh nhanh' })
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(selected).not.toHaveBeenCalled()
    await waitFor(() => expect(document.activeElement).toBe(trigger))
  })

  it('ignores stationary mouseEnter/pointerMove while scrolling with ArrowDown and only moves on real pointer movement', async () => {
    const user = userEvent.setup()
    renderWithIntl(<PaletteHarness groups={makeGroups} />)

    const combobox = await screen.findByRole('combobox', { name: 'Bảng lệnh nhanh' })
    await user.click(combobox)
    const options = screen.getAllByRole('option')
    fireEvent.pointerMove(options[0]!, { clientX: 120, clientY: 160 })

    await user.keyboard('{ArrowDown}{ArrowDown}')
    expect(screen.getAllByRole('option')[2]).toHaveAttribute('aria-selected', 'true')

    fireEvent.mouseEnter(options[0]!)
    fireEvent.pointerMove(options[0]!, { clientX: 120, clientY: 160 })
    expect(screen.getAllByRole('option')[2]).toHaveAttribute('aria-selected', 'true')

    fireEvent.pointerMove(options[0]!, { clientX: 145, clientY: 190 })
    expect(screen.getAllByRole('option')[0]).toHaveAttribute('aria-selected', 'true')
  })
})
