import { createMemoryHistory, createRootRoute, createRoute, createRouter, Link, RouterProvider } from '@tanstack/react-router'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import { useLeaveGuard } from './use-leave-guard'

function Form({ dirty }: { dirty: boolean }) {
  const guard = useLeaveGuard(dirty)
  return (
    <>
      <Link to={"/away" as never}>Đi</Link>
      {guard.blocked ? (
        <>
          <button onClick={guard.stay}>Ở lại</button>
          <button onClick={guard.leave}>Rời đi</button>
        </>
      ) : null}
    </>
  )
}

function open(dirty: boolean) {
  const root = createRootRoute()
  const form = createRoute({ getParentRoute: () => root, path: '/', component: () => <Form dirty={dirty} /> })
  const away = createRoute({ getParentRoute: () => root, path: '/away', component: () => <p>away page</p> })
  const history = createMemoryHistory({ initialEntries: ['/'] })
  render(<RouterProvider router={createRouter({ routeTree: root.addChildren([form, away]), history })} />)
  return history
}

describe('useLeaveGuard', () => {
  it('lets the learner leave a page with nothing unsaved', async () => {
    open(false)
    await userEvent.click(await screen.findByRole('link', { name: 'Đi' }))
    expect(await screen.findByText('away page')).toBeInTheDocument()
  })

  it('holds a page with unsaved changes until the learner chooses to stay or leave (SCR-C-UNSAVED-GUARD)', async () => {
    open(true)
    await userEvent.click(await screen.findByRole('link', { name: 'Đi' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Ở lại' }))
    expect(screen.queryByText('away page')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('link', { name: 'Đi' }))
    await act(async () => userEvent.click(await screen.findByRole('button', { name: 'Rời đi' })))
    expect(await screen.findByText('away page')).toBeInTheDocument()
  })
})
