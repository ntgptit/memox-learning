import { useNavigate, type NavigateOptions } from '@tanstack/react-router'
import { useEffect, useRef } from 'react'

export function RedirectOnce(props: NavigateOptions) {
  const navigate = useNavigate()
  const first = useRef(props)
  useEffect(() => {
    void navigate({ ...first.current, replace: true })
  }, [navigate])
  return null
}
