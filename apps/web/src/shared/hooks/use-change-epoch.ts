import { useState } from 'react'

export function useChangeEpoch(signature: string | null): number {
  const [seen, setSeen] = useState<{ signature: string | null; epoch: number }>({ signature: null, epoch: 0 })
  if (signature === null || signature === seen.signature) return seen.epoch
  const epoch = seen.signature === null ? seen.epoch : seen.epoch + 1
  setSeen({ signature, epoch })
  return epoch
}
