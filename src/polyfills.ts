/**
 * 针对旧版 Android System WebView（例如 Android 12 系统镜像自带的 Chromium 91）
 * 的轻量运行时兜底。只补齐第三方依赖会用到的标准 API，不改变现代浏览器的行为。
 */

type AtCapable = { at?: (index: number) => unknown }

function defineAt(target: object, isString: boolean): void {
  Object.defineProperty(target, 'at', {
    value(this: string | unknown[], index: number): unknown {
      const len = this.length
      let k = Math.trunc(index) || 0
      if (k < 0) k += len
      if (k < 0 || k >= len) return undefined
      return isString ? (this as string).charAt(k) : this[k]
    },
    writable: true,
    configurable: true,
  })
}

if (typeof (Array.prototype as AtCapable).at !== 'function') {
  defineAt(Array.prototype, false)
}

if (typeof (String.prototype as unknown as AtCapable).at !== 'function') {
  defineAt(String.prototype, true)
}

if (typeof Object.hasOwn !== 'function') {
  Object.defineProperty(Object, 'hasOwn', {
    value: (obj: object, key: PropertyKey) => Object.prototype.hasOwnProperty.call(obj, key),
    writable: true,
    configurable: true,
  })
}

if (typeof Array.prototype.findLast !== 'function') {
  Object.defineProperty(Array.prototype, 'findLast', {
    value<T>(this: T[], predicate: (value: T, index: number, array: T[]) => unknown, thisArg?: unknown): T | undefined {
      for (let i = this.length - 1; i >= 0; i -= 1) {
        if (predicate.call(thisArg, this[i], i, this)) return this[i]
      }
      return undefined
    },
    writable: true,
    configurable: true,
  })
}

if (typeof Array.prototype.findLastIndex !== 'function') {
  Object.defineProperty(Array.prototype, 'findLastIndex', {
    value<T>(this: T[], predicate: (value: T, index: number, array: T[]) => unknown, thisArg?: unknown): number {
      for (let i = this.length - 1; i >= 0; i -= 1) {
        if (predicate.call(thisArg, this[i], i, this)) return i
      }
      return -1
    },
    writable: true,
    configurable: true,
  })
}

if (typeof globalThis.structuredClone !== 'function') {
  Object.defineProperty(globalThis, 'structuredClone', {
    value<T>(value: T): T {
      // 聊天与状态数据都是可 JSON 序列化的普通对象，旧 WebView 用深拷贝兜底即可
      return JSON.parse(JSON.stringify(value)) as T
    },
    writable: true,
    configurable: true,
  })
}
