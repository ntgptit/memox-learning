import { useRouter, type LinkProps } from '@tanstack/react-router'

export function useExamHref() {
  const router = useRouter()
  return (link: Pick<LinkProps, 'to' | 'params' | 'search'>) => router.buildLocation(link as never).href
}
