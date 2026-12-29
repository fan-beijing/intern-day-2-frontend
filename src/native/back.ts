export type BackAction = { type: 'navigate'; to: string } | { type: 'minimize' }

/**
 * Android 返回键的路由决策：
 * 账本页回到活动页；其余顶层页面最小化应用，避免按一次返回就直接退出。
 */
export function resolveBackAction(pathname: string): BackAction {
  if (pathname === '/ledger') return { type: 'navigate', to: '/assistant' }
  return { type: 'minimize' }
}
