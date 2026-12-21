import { ImportView } from '../ui/import-view'
import { useImportPage } from './use-import-page'

export function ImportScreen({ onImported }: { onImported: (deckId: string) => void }) {
  const page = useImportPage(onImported)
  return <ImportView {...page} />
}
