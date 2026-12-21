import { SearchView } from '../ui/search-view'
import { useSearchPage, type SearchPageInput } from './use-search-page'

export function SearchScreen(props: SearchPageInput) {
  return <SearchView {...useSearchPage(props)} />
}
