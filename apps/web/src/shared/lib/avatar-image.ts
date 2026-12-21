export const AVATAR_SIZE = 256
export const AVATAR_INPUT_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const
export const AVATAR_MAX_INPUT_BYTES = 10 * 1024 * 1024
export const AVATAR_MAX_BYTES = 1024 * 1024

export type AvatarRefusal = 'type' | 'too_large' | 'unreadable'

export function checkAvatarInput(file: { type: string; size: number }): AvatarRefusal | null {
  if (!(AVATAR_INPUT_TYPES as readonly string[]).includes(file.type)) return 'type'
  if (file.size > AVATAR_MAX_INPUT_BYTES) return 'too_large'
  return null
}

export interface CropRect {
  sx: number
  sy: number
  size: number
}

export function squareCrop(width: number, height: number): CropRect {
  const size = Math.min(width, height)
  return { sx: Math.floor((width - size) / 2), sy: Math.floor((height - size) / 2), size }
}

export interface AvatarCanvas {
  decode(file: File): Promise<{ width: number; height: number; draw: (rect: CropRect, edge: number) => Promise<Blob | null> }>
}

export async function prepareAvatar(file: File, canvas: AvatarCanvas = browserCanvas): Promise<{ file: File } | { refusal: AvatarRefusal }> {
  const refusal = checkAvatarInput(file)
  if (refusal !== null) return { refusal }
  try {
    const image = await canvas.decode(file)
    if (image.width <= 0 || image.height <= 0) return { refusal: 'unreadable' }
    const blob = await image.draw(squareCrop(image.width, image.height), AVATAR_SIZE)
    if (blob === null || blob.size === 0 || blob.size > AVATAR_MAX_BYTES) return { refusal: 'unreadable' }
    return { file: new File([blob], 'avatar.webp', { type: 'image/webp' }) }
  } catch {
    return { refusal: 'unreadable' }
  }
}

const browserCanvas: AvatarCanvas = {
  async decode(file) {
    const bitmap = await createImageBitmap(file)
    return {
      width: bitmap.width,
      height: bitmap.height,
      draw: (rect, edge) => {
        const canvas = document.createElement('canvas')
        canvas.width = edge
        canvas.height = edge
        const context = canvas.getContext('2d')
        if (context === null) return Promise.resolve(null)
        context.drawImage(bitmap, rect.sx, rect.sy, rect.size, rect.size, 0, 0, edge, edge)
        bitmap.close()
        return new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', 0.85))
      },
    }
  },
}
