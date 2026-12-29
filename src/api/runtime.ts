import { Capacitor } from '@capacitor/core'

/**
 * CopilotKit Runtime 地址。
 * 网页端默认走同源代理 /api/copilotkit；Android App 里没有 Vite 代理，
 * 需要通过 VITE_RUNTIME_URL 指向开发机上运行的 Runtime。
 */
export const RUNTIME_URL = (import.meta.env.VITE_RUNTIME_URL ?? '/api/copilotkit').replace(/\/$/, '')

export const hasConfiguredRuntime = Boolean(import.meta.env.VITE_RUNTIME_URL)

/** 是否运行在 Capacitor 原生壳（Android App）里 */
export const isNativeApp = Capacitor.isNativePlatform()
