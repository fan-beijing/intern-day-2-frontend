import { createContext } from 'react'

import type { User } from '../api/types'

export type AuthStatus = 'booting' | 'guest' | 'authed' | 'offline'

export interface AuthState {
  status: AuthStatus
  user: User | null
  /** 被动退出登录（凭证失效）时给登录页的提示 */
  notice: string
  /** 启动校验时连不上后端的原因（保留本地令牌，不误判为登录失效） */
  bootError: string
  /** 启动校验失败后重新向后端确认登录状态 */
  retryBoot: () => void
  login: (username: string, password: string) => Promise<void>
  logout: () => Promise<void>
  clearNotice: () => void
}

export const AuthContext = createContext<AuthState | null>(null)
