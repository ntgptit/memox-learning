import { describe, expect, it, vi } from 'vitest'

import { AVATAR_MAX_BYTES, AVATAR_MAX_INPUT_BYTES, AVATAR_SIZE, checkAvatarInput, prepareAvatar, squareCrop, type AvatarCanvas } from './avatar-image'

const pick = (type = 'image/jpeg', size = 1000) => new File([new Uint8Array(size)], 'photo.jpg', { type })

describe('checkAvatarInput', () => {
  it('takes png, jpeg and webp up to 10 MiB', () => {
    expect(checkAvatarInput({ type: 'image/png', size: 5 })).toBeNull()
    expect(checkAvatarInput({ type: 'image/gif', size: 5 })).toBe('type')
    expect(checkAvatarInput({ type: 'application/pdf', size: 5 })).toBe('type')
    expect(checkAvatarInput({ type: 'image/webp', size: AVATAR_MAX_INPUT_BYTES + 1 })).toBe('too_large')
  })
})

describe('squareCrop', () => {
  it('centres the square on the longer side', () => {
    expect(squareCrop(400, 300)).toEqual({ sx: 50, sy: 0, size: 300 })
    expect(squareCrop(300, 400)).toEqual({ sx: 0, sy: 50, size: 300 })
    expect(squareCrop(200, 200)).toEqual({ sx: 0, sy: 0, size: 200 })
  })
})

describe('prepareAvatar', () => {
  const canvasDrawing = (blob: Blob | null, size = { width: 400, height: 300 }) => {
    const draw = vi.fn().mockResolvedValue(blob)
    const canvas: AvatarCanvas = { decode: vi.fn().mockResolvedValue({ ...size, draw }) }
    return { canvas, draw }
  }

  it('crops to the centred square, scales to the avatar size and returns a webp file', async () => {
    const { canvas, draw } = canvasDrawing(new Blob(['x'.repeat(2000)], { type: 'image/webp' }))
    const result = await prepareAvatar(pick(), canvas)
    expect(draw).toHaveBeenCalledWith({ sx: 50, sy: 0, size: 300 }, AVATAR_SIZE)
    expect(result).toMatchObject({ file: { name: 'avatar.webp', type: 'image/webp' } })
  })

  it('refuses a wrong type without decoding, and an output over the server limit or empty', async () => {
    const { canvas } = canvasDrawing(null)
    expect(await prepareAvatar(pick('image/gif'), canvas)).toEqual({ refusal: 'type' })
    expect(canvas.decode).not.toHaveBeenCalled()
    expect(await prepareAvatar(pick(), canvasDrawing(new Blob([new Uint8Array(AVATAR_MAX_BYTES + 1)])).canvas)).toEqual({ refusal: 'unreadable' })
    expect(await prepareAvatar(pick(), canvasDrawing(null).canvas)).toEqual({ refusal: 'unreadable' })
  })

  it('says unreadable when the image cannot be decoded', async () => {
    const canvas: AvatarCanvas = { decode: vi.fn().mockRejectedValue(new Error('bad image')) }
    expect(await prepareAvatar(pick(), canvas)).toEqual({ refusal: 'unreadable' })
  })
})
