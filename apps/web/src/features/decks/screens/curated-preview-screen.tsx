import { CuratedPreviewView } from '../ui/curated-preview-view'
import { useCuratedPreviewPage } from './use-curated-preview-page'

export function CuratedPreviewScreen({ deckId }: { deckId: string }) {
  return <CuratedPreviewView {...useCuratedPreviewPage(deckId)} />
}
