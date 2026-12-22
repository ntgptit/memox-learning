import { Button } from '@/components/ui/button'
import { AdminPageHeader, AdminPageShell, BentoGrid, BentoGridItem, FocusPageShell, SectionHeading, SectionSurface, StagePageShell, WorkbenchShell } from '@/shared/ui'

import { Sample, ShowcaseSection } from './showcase-section'

export function ShowcaseBlueprints() {
  return (
    <ShowcaseSection
      id="blueprints"
      title="Bề mặt & Khuôn bố cục (Phase 3)"
      note="Bốn biến thể SectionSurface (raised, tray, outlined, plain), SectionHeading, BentoGrid (@container min-w-0) và bốn Screen Blueprints dùng chung."
    >
      <Sample label="SectionSurface (raised · tray · outlined · plain) & BentoGrid">
        <div className="rounded-3xl bg-surface-tint p-4 md:p-6">
          <div className="flex flex-col gap-4">
            <SectionHeading title="Khối bề mặt chuẩn" description="Nhóm bằng khoảng cách trước, hộp sau — không lồng raised trong raised." more={<Button variant="link" size="sm">Xem thêm</Button>} />
            <BentoGrid columns={2}>
              <BentoGridItem>
                <SectionSurface surface="raised" className="flex flex-1 flex-col gap-1">
                  <p className="type-item text-foreground">surface="raised"</p>
                  <p className="type-meta text-muted-foreground">Khối Bento chính nổi trên nền --surface-tint với shadow-card-rest.</p>
                </SectionSurface>
              </BentoGridItem>
              <BentoGridItem>
                <SectionSurface surface="tray" className="flex flex-1 flex-col gap-1">
                  <p className="type-item text-foreground">surface="tray"</p>
                  <p className="type-meta text-muted-foreground">Khay lệnh/chỉ số nổi trên mép dưới dải bg-stage với shadow-popover-elevated.</p>
                </SectionSurface>
              </BentoGridItem>
              <BentoGridItem>
                <SectionSurface surface="outlined" density="compact" className="flex flex-1 flex-col gap-1">
                  <p className="type-item text-foreground">surface="outlined"</p>
                  <p className="type-meta text-muted-foreground">Khung viền nhẹ không bóng cho vùng thông tin phụ trợ.</p>
                </SectionSurface>
              </BentoGridItem>
              <BentoGridItem>
                <SectionSurface surface="plain" className="flex flex-1 flex-col gap-1">
                  <p className="type-item text-foreground">surface="plain"</p>
                  <p className="type-meta text-muted-foreground">Không viền, không đệm — đặt trực tiếp trên nền trang.</p>
                </SectionSurface>
              </BentoGridItem>
            </BentoGrid>
          </div>
        </div>
      </Sample>
      <Sample label="Screen Blueprints (StagePageShell · FocusPageShell · AdminPageShell · WorkbenchShell)">
        <BentoGrid columns={2} className="w-full max-w-5xl">
          <BentoGridItem>
            <div data-preview-frame="" className="w-full overflow-hidden rounded-3xl border border-border">
              <StagePageShell
                mist={false}
                bandPart={undefined}
                trayOffset="compact"
                band={<div className="px-4 pt-4 pb-8"><p className="type-item text-foreground">StagePageShell</p><p className="type-meta text-muted-foreground">Dải tối bg-stage + khay z-10 + thân @container</p></div>}
                tray={<SectionSurface surface="tray" density="compact"><p className="type-meta text-foreground">Khay nổi (z-10)</p></SectionSurface>}
                bodyClassName="pt-4 pb-4"
              >
                <SectionSurface density="compact"><p className="type-meta text-muted-foreground">Thân trang trên --surface-tint</p></SectionSurface>
              </StagePageShell>
            </div>
          </BentoGridItem>
          <BentoGridItem>
            <div data-preview-frame="" className="max-h-60 w-full overflow-hidden rounded-3xl border border-border">
              <FocusPageShell
                mainPart={undefined}
                topBar={<div className="border-b border-border bg-background/92 px-4 py-2 type-label text-foreground">FocusPageShell · StickyBar</div>}
                mainClassName="min-h-0 py-4"
                width="narrow"
              >
                <SectionSurface density="compact"><p className="type-meta text-muted-foreground">Vùng tập trung 640–800 px, không dải tối</p></SectionSurface>
              </FocusPageShell>
            </div>
          </BentoGridItem>
          <BentoGridItem spanFull>
            <div data-preview-frame="" className="w-full overflow-hidden rounded-3xl border border-border bg-background">
              <AdminPageShell measure="standard" density="compact">
                <AdminPageHeader title="AdminPageShell" subtitle="Bốn bề rộng chuẩn + @container min-w-0" />
              </AdminPageShell>
            </div>
          </BentoGridItem>
          <BentoGridItem spanFull>
            <div data-preview-frame="" className="w-full overflow-hidden rounded-3xl border border-border">
              <WorkbenchShell
                className="pb-4"
                nav={<SectionSurface density="compact"><p className="type-meta text-foreground">Nav (@container)</p></SectionSurface>}
                preview={<SectionSurface density="compact"><p className="type-meta text-foreground">Preview (@container)</p></SectionSurface>}
              >
                <SectionSurface density="compact"><p className="type-meta text-foreground">WorkbenchShell Main (@container)</p></SectionSurface>
              </WorkbenchShell>
            </div>
          </BentoGridItem>
        </BentoGrid>
      </Sample>
    </ShowcaseSection>
  )
}
