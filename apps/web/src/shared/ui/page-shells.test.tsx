import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { AdminPageHeader, AdminPageShell, FocusPageShell, StagePageShell, WorkbenchShell } from './page-shells'

describe('StagePageShell', () => {
  it('keeps the head flat on the page by default: no dark stage, no shadow, edges in line with the body', () => {
    const { container } = render(
      <StagePageShell launchState="ready" tone="exam" band={<h1>Thi thử</h1>} tray={<div>Tray</div>}>
        <p>Nội dung</p>
      </StagePageShell>,
    )
    const shell = container.querySelector('[data-slot="stage-page-shell"]')
    expect(shell).toHaveAttribute('data-launch-state', 'ready')
    expect(shell).toHaveAttribute('data-surface', 'flat')
    const band = container.querySelector('[data-part="band"]')
    expect(band).toHaveClass('text-foreground', 'md:-mx-10')
    expect(band).not.toHaveClass('dark')
    expect(band).not.toHaveClass('scheme-stage')
    expect(band).not.toHaveClass('bg-stage')
    expect(band).not.toHaveClass('bg-stage-exam')
    expect(band).not.toHaveClass('shadow-paper-lift')
    expect(container.querySelector('[data-slot="stage-page-tray"]')).toHaveClass('relative', 'z-10', '-mt-6', 'mx-4', 'md:mx-0')
    expect(band?.parentElement).toHaveClass('overflow-x-clip')
    expect(container.querySelector('[data-slot="stage-page-body"]')).toHaveClass('@container', 'min-w-0')
  })

  it('draws the dark block in the shape of the hubs when the head holds the main action', () => {
    const { container } = render(
      <StagePageShell surface="stage" tone="exam" band={<h1>Kết quả</h1>} tray={<div>Tray</div>}>
        <p>Nội dung</p>
      </StagePageShell>,
    )
    expect(container.querySelector('[data-slot="stage-page-shell"]')).toHaveAttribute('data-surface', 'stage')
    const band = container.querySelector('[data-part="band"]')
    expect(band).toHaveClass('dark', 'scheme-stage', 'bg-stage', 'bg-stage-exam', 'overflow-x-clip', 'shadow-paper-lift')
    expect(band).toHaveClass('mx-4', 'mt-4', 'rounded-4xl', 'md:mx-0', 'md:mt-0')
    expect(band).not.toHaveClass('rounded-b-4xl')
    expect(container.querySelector('[data-slot="stage-page-tray"]')).toHaveClass('-mt-6', 'mx-4', 'md:mx-10')
    expect(band?.parentElement).not.toHaveClass('overflow-x-clip')
  })
})

describe('FocusPageShell', () => {
  it('provides full-height surface tint with sticky bar slot and @container focus main', () => {
    const { container } = render(
      <FocusPageShell slot="session-frame" topBar={<header>Top</header>} width="standard">
        <p>Card</p>
      </FocusPageShell>,
    )
    expect(container.querySelector('[data-slot="session-frame"]')).toHaveClass('min-h-vvh', 'bg-surface-tint')
    expect(container.querySelector('[data-part="focusmain"]')).toHaveClass('@container', 'max-w-240', 'min-w-0')
  })
})

describe('AdminPageShell & AdminPageHeader', () => {
  it('wraps adminPageVariants with @container and renders header slots', () => {
    const { container } = render(
      <AdminPageShell measure="wide" density="compact">
        <AdminPageHeader title="Người dùng" subtitle="Quản lý tài khoản" actions={<button type="button">Mời</button>} />
      </AdminPageShell>,
    )
    expect(container.querySelector('[data-slot="admin-page-shell"]')).toHaveClass('@container', 'max-w-360')
    expect(screen.getByRole('heading', { level: 1, name: 'Người dùng' })).toBeInTheDocument()
    expect(screen.getByText('Quản lý tài khoản')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Mời' })).toBeInTheDocument()
  })
})

describe('WorkbenchShell', () => {
  it('attaches @container min-w-0 to nav, main, and preview panes with z-20 sticky chrome', () => {
    const { container } = render(
      <WorkbenchShell header={<div>Head</div>} nav={<nav>Groups</nav>} preview={<aside>Preview</aside>}>
        <section>Editor</section>
      </WorkbenchShell>,
    )
    expect(container.querySelector('[data-slot="workbench-grid"]')).toHaveClass('lg:flex-row')
    expect(container.querySelector('[data-slot="workbench-nav"]')).toHaveClass('@container', 'min-w-0', 'lg:z-20')
    expect(container.querySelector('[data-slot="workbench-main"]')).toHaveClass('@container', 'min-w-0')
    expect(container.querySelector('[data-slot="workbench-preview"]')).toHaveClass('@container', 'min-w-0', 'xl:z-20')
  })
})
