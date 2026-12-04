import { afterEach, describe, expect, it, vi } from 'vitest'
import { isFullscreenSupported, requestFullscreen, toggleFullscreen } from './fullscreen.ts'

const doc = document as unknown as Record<string, unknown>

function setSupport(enabled: boolean): void {
  Object.defineProperty(document, 'fullscreenEnabled', { configurable: true, value: enabled })
}

function setElement(el: Element | null): void {
  Object.defineProperty(document, 'fullscreenElement', { configurable: true, value: el })
}

afterEach(() => {
  delete doc['fullscreenEnabled']
  delete doc['fullscreenElement']
  delete doc['exitFullscreen']
  delete (document.documentElement as unknown as Record<string, unknown>)['requestFullscreen']
})

describe('requestFullscreen (R4.5)', () => {
  it('resolves false without throwing when the browser refuses', async () => {
    setSupport(true)
    setElement(null)
    document.documentElement.requestFullscreen = vi.fn().mockRejectedValue(new TypeError('Permissions check failed'))
    await expect(requestFullscreen()).resolves.toBe(false)
  })

  it('resolves false when full screen is not supported', async () => {
    setSupport(false)
    const request = vi.fn()
    document.documentElement.requestFullscreen = request
    await expect(requestFullscreen()).resolves.toBe(false)
    expect(request).not.toHaveBeenCalled()
  })

  it('resolves true after a successful request', async () => {
    setSupport(true)
    setElement(null)
    document.documentElement.requestFullscreen = vi.fn().mockResolvedValue(undefined)
    await expect(requestFullscreen()).resolves.toBe(true)
  })

  it('does nothing when already full screen', async () => {
    setSupport(true)
    setElement(document.documentElement)
    const request = vi.fn()
    document.documentElement.requestFullscreen = request
    await expect(requestFullscreen()).resolves.toBe(true)
    expect(request).not.toHaveBeenCalled()
  })
})

describe('toggleFullscreen', () => {
  it('leaves full screen when in it', async () => {
    setSupport(true)
    setElement(document.documentElement)
    const exit = vi.fn().mockResolvedValue(undefined)
    doc['exitFullscreen'] = exit
    await expect(toggleFullscreen()).resolves.toBe(false)
    expect(exit).toHaveBeenCalledTimes(1)
  })

  it('does not throw when leaving fails', async () => {
    setSupport(true)
    setElement(document.documentElement)
    doc['exitFullscreen'] = vi.fn().mockRejectedValue(new Error('no'))
    await expect(toggleFullscreen()).resolves.toBe(true)
  })

  it('enters full screen when not in it', async () => {
    setSupport(true)
    setElement(null)
    document.documentElement.requestFullscreen = vi.fn().mockResolvedValue(undefined)
    await expect(toggleFullscreen()).resolves.toBe(true)
  })
})

describe('isFullscreenSupported', () => {
  it('follows document.fullscreenEnabled', () => {
    setSupport(true)
    expect(isFullscreenSupported()).toBe(true)
    setSupport(false)
    expect(isFullscreenSupported()).toBe(false)
  })
})
