import { ShowcaseBlueprints } from './showcase-blueprints'
import { ShowcaseBrand } from './showcase-brand'
import { ShowcaseChoices } from './showcase-choices'
import { ShowcaseDialog } from './showcase-dialog'
import { ShowcaseControls } from './showcase-controls'
import { ShowcaseData } from './showcase-data'
import { ShowcaseDepth } from './showcase-depth'
import { ShowcaseFeedback } from './showcase-feedback'
import { ShowcaseFoundations } from './showcase-foundations'
import { ShowcaseFrame } from './showcase-frame'
import { ShowcaseIllustrations } from './showcase-illustrations'
import { ShowcaseObjectLift } from './showcase-object-lift'
import { ShowcaseObjects } from './showcase-objects'

export function ShowcasePage() {
  return (
    <main id="main-content" className="min-h-dvh bg-background text-foreground">
      <div className="mx-auto flex w-full max-w-312 flex-col px-4 py-8 md:px-6 md:py-12">
        <header className="flex flex-col gap-2 pb-6">
          <h1 className="type-title">shadcn</h1>
          <p className="text-muted-foreground type-body">Base UI, style luma, token của kit.css, thang chữ B, vật thể của bốn trụ cột.</p>
        </header>
        <ShowcaseFrame />
        <ShowcaseBlueprints />
        <ShowcaseBrand />
        <ShowcaseObjects />
        <ShowcaseObjectLift />
        <ShowcaseIllustrations />
        <ShowcaseFoundations />
        <ShowcaseDepth />
        <ShowcaseControls />
        <ShowcaseChoices />
        <ShowcaseFeedback />
        <ShowcaseData />
        <ShowcaseDialog />
      </div>
    </main>
  )
}
