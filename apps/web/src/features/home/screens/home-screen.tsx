import { HomeView } from '../ui/home-view'
import { useHomePage } from './use-home-page'

export function HomeScreen() {
  const data = useHomePage()
  return <HomeView data={data} />
}
