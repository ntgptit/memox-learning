import { CuratedLibraryView } from '../ui/curated-library-view'
import { useCuratedLibraryPage } from './use-curated-library-page'

export function CuratedLibraryScreen() {
  return <CuratedLibraryView {...useCuratedLibraryPage()} />
}
