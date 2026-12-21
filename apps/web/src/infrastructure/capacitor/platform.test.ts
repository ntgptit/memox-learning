import { describe, expect, it } from 'vitest'

import { appPlatform, isNativeApp, platformFrom } from './platform'

describe('platformFrom', () => {
  it('recognises the two native shells', () => {
    expect(platformFrom('android')).toBe('android')
    expect(platformFrom('ios')).toBe('ios')
  })

  it('treats every other platform name as web', () => {
    expect(platformFrom('web')).toBe('web')
    expect(platformFrom('electron')).toBe('web')
    expect(platformFrom('')).toBe('web')
  })
})

describe('appPlatform', () => {
  it('reports web outside the Capacitor shell, so the PWA keeps its service worker', () => {
    expect(appPlatform).toBe('web')
    expect(isNativeApp).toBe(false)
  })
})
