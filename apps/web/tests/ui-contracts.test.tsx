import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { Button } from '@/components/ui/button'
import { SectionSurface, StagePageShell } from '@/shared/ui'

import { assertScreenContracts, findScreenContractViolations } from './ui-contracts'

describe('assertScreenContracts', () => {
  it('passes a well-formed StagePageShell with one primary button, non-nested raised surfaces, and guarded data-free-name', () => {
    const { container } = render(
      <StagePageShell
        band={
          <div className="flex flex-col gap-3">
            <div aria-hidden="false" className="flex min-w-0 items-center gap-2">
              <h1 data-free-name="" className="truncate type-title">Bộ từ vựng dài</h1>
            </div>
            <Button>Ôn tập ngay</Button>
            <div aria-hidden="true" inert>
              <Button>Slide ẩn</Button>
            </div>
          </div>
        }
        tray={<SectionSurface surface="tray">Khay</SectionSurface>}
      >
        <SectionSurface>
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <p data-free-name="" className="break-words type-item">Tên người dùng tự gõ</p>
            </div>
            <Button variant="outline">Phụ</Button>
          </div>
          <SectionSurface surface="outlined">Khối phụ</SectionSurface>
        </SectionSurface>
      </StagePageShell>,
    )
    expect(() => assertScreenContracts(container)).not.toThrow()
  })

  it('catches raised-in-raised SectionSurface across component boundaries unless isolated by data-preview-frame', () => {
    function InnerFeatureCard() {
      return <SectionSurface>Thẻ con bị bọc thừa</SectionSurface>
    }
    const bad = render(
      <SectionSurface>
        <InnerFeatureCard />
      </SectionSurface>,
    )
    expect(findScreenContractViolations(bad.container)).toEqual([
      expect.stringMatching(/^nested-raised-surface:/),
    ])
    expect(() => assertScreenContracts(bad.container)).toThrow(/nested-raised-surface/)

    const isolated = render(
      <SectionSurface>
        <div data-preview-frame="">
          <InnerFeatureCard />
        </div>
      </SectionSurface>,
    )
    expect(() => assertScreenContracts(isolated.container)).not.toThrow()
  })

  it('catches outer margin on [data-feature-root] and direct Blueprint slot children', () => {
    const { container } = render(
      <StagePageShell band={<div>Band</div>}>
        <section className="mt-6 flex flex-col gap-3">Lỗi tự đẩy margin trên</section>
        <div data-feature-root="" className="md:mx-4">Lỗi margin ngang</div>
      </StagePageShell>,
    )
    const violations = findScreenContractViolations(container)
    expect(violations).toHaveLength(2)
    expect(violations[0]).toMatch(/feature-root-margin:.*mt-6/)
    expect(violations[1]).toMatch(/feature-root-margin:.*md:mx-4/)
  })

  it('enforces at most 1 active primary button while ignoring inert/aria-hidden slides and respecting allowMultiplePrimaryIn', () => {
    const { container } = render(
      <div>
        <Button>Hành động chính 1</Button>
        <div data-custom-zone="">
          <Button>Hành động chính 2</Button>
        </div>
      </div>,
    )
    expect(() => assertScreenContracts(container)).toThrow(/single-primary-button/)
    expect(() => assertScreenContracts(container, { allowMultiplePrimaryIn: '[data-custom-zone]' })).not.toThrow()
  })

  it('catches unguarded [data-free-name] inside flex/grid even when an outer Blueprint shell carries min-w-0', () => {
    const { container } = render(
      <StagePageShell band={<div>Band</div>}>
        <div className="flex items-center gap-3">
          <div>
            <span data-free-name="">Chuỗi tên rất dài không có min-w-0 hay truncate</span>
          </div>
        </div>
      </StagePageShell>,
    )
    expect(() => assertScreenContracts(container)).toThrow(/free-name-overflow-guard/)
  })

  it('catches a grid whose picture hides at the large text size while two other cells are placed by the browser, so one of them jumps into the freed cell', () => {
    const bad = render(
      <div className="grid grid-cols-stage-figure">
        <h2>Chưa có bài học nào</h2>
        <div>Sách sẽ hiện ở đây.</div>
        <div aria-hidden="true" className="col-start-2 row-start-1 large-type:hidden" />
        <div className="row-start-3">Nút</div>
      </div>,
    )
    expect(findScreenContractViolations(bad.container)).toEqual([expect.stringMatching(/^hidden-cell-reflow:.*Chưa có bài học nào.*Sách sẽ hiện ở đây/)])

    const pinned = render(
      <div className="grid grid-cols-stage-figure">
        <div aria-hidden="true" className="absolute inset-0" />
        <h2 className="col-start-1 row-start-1">Chưa có bài học nào</h2>
        <div className="col-start-1 row-start-2">Sách sẽ hiện ở đây.</div>
        <div aria-hidden="true" className="col-start-2 row-start-1 large-type:max-lg:hidden" />
      </div>,
    )
    expect(findScreenContractViolations(pinned.container)).toEqual([])

    const oneAuto = render(
      <div className="grid grid-cols-stage-figure">
        <div>Chữ</div>
        <div aria-hidden="true" className="col-start-2 row-start-1 large-type:hidden" />
        <div className="col-span-2 row-start-2">Nút</div>
      </div>,
    )
    expect(findScreenContractViolations(oneAuto.container)).toEqual([])
  })
})
