import { afterEach, describe, expect, it, vi } from 'vitest'

import { newUuid } from './id'

describe('newUuid', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('优先使用原生 crypto.randomUUID', () => {
    vi.stubGlobal('crypto', { randomUUID: () => 'native-uuid' })
    expect(newUuid()).toBe('native-uuid')
  })

  it('旧版 WebView 没有 randomUUID 时生成合法 v4 UUID 且不报错', () => {
    vi.stubGlobal('crypto', {
      getRandomValues: (bytes: Uint8Array) => {
        for (let i = 0; i < bytes.length; i += 1) bytes[i] = i
        return bytes
      },
    })
    const id = newUuid()
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  })
})
