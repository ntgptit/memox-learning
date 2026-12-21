import { screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { FrameTitleContext, useFrameTitleState } from '@/shared/hooks/use-frame-title'

import { renderWithIntl } from '../../../../tests/render'

import { SettingsGroupScreen } from './settings-group-screen'

vi.mock('./use-settings-data', () => ({ useSettingsData: () => ({}) }))
vi.mock('./audio-screen', () => ({ AudioScreen: () => <p>audio body</p> }))
vi.mock('../ui/settings-page', () => ({ SettingsPage: ({ children }: { children: ReactNode }) => <div>{children}</div> }))

function Bar({ children }: { children: ReactNode }) {
  const { title, setTitle } = useFrameTitleState()
  return (
    <FrameTitleContext value={setTitle}>
      <p data-testid="bar">{title ?? 'Cài đặt'}</p>
      {children}
    </FrameTitleContext>
  )
}

describe('SettingsGroupScreen phone bar name (S42, ST-C-SHELL-AREAS-PHONE)', () => {
  it('names the group in the phone bar, not Cài đặt', async () => {
    renderWithIntl(
      <Bar>
        <SettingsGroupScreen group="audio" isStaff={false} signOut={null} defaultSite={null} />
      </Bar>,
    )
    await screen.findByText('audio body')
    expect(screen.getByTestId('bar')).toHaveTextContent('Âm thanh')
  })
})
