import { describe, expect, it } from 'vitest'

// 导入即安装兜底（现代环境已有这些 API 时不会覆盖）
import '../polyfills'

describe('polyfills 与旧 WebView 兼容', () => {
  it('数组与字符串的 at 支持负索引', () => {
    expect(['a', 'b', 'c'].at(-1)).toBe('c')
    expect(['a', 'b', 'c'].at(5)).toBeUndefined()
    expect('abc'.at(-1)).toBe('c')
  })

  it('Object.hasOwn 与 findLastIndex 可用', () => {
    expect(Object.hasOwn({ a: 1 }, 'a')).toBe(true)
    expect(Object.hasOwn({}, 'a')).toBe(false)
    expect([1, 2, 3, 4].findLastIndex((n) => n % 2 === 0)).toBe(3)
  })
})
