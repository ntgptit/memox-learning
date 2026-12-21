const MIB = 1024 * 1024

export function formatBytes(bytes: number): string {
  if (bytes < MIB) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / MIB).toFixed(1)} MB`
}
