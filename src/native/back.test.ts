import { describe, expect, it } from 'vitest'

import { resolveBackAction } from './back'

describe('Android 返回键路由决策', () => {
  it('账本页返回到活动页', () => {
    expect(resolveBackAction('/ledger')).toEqual({ type: 'navigate', to: '/assistant' })
  })

  it('顶层页面最小化应用而不是直接退出', () => {
    expect(resolveBackAction('/assistant')).toEqual({ type: 'minimize' })
    expect(resolveBackAction('/login')).toEqual({ type: 'minimize' })
  })
})
