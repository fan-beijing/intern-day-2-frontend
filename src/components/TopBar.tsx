import { Link, NavLink } from 'react-router-dom'

import type { User } from '../api/types'

interface Props {
  user?: User | null
  onLogout?: () => void
  loggingOut?: boolean
}

export default function TopBar({ user, onLogout, loggingOut = false }: Props) {
  return (
    <header className="topbar">
      <Link className="brand" to={user ? '/assistant' : '/login'}>
        <span className="seal" aria-hidden="true">
          憩
        </span>
        <div>
          <div className="brand-title">雪庐日常</div>
          <div className="brand-sub">工作间隙活动 · 个人账目</div>
        </div>
      </Link>

      {user ? (
        <nav className="topbar-nav" aria-label="主导航">
          <NavLink
            to="/assistant"
            className={({ isActive }) => (isActive ? 'nav-link is-active' : 'nav-link')}
          >
            活动助手
          </NavLink>
          <NavLink
            to="/ledger"
            className={({ isActive }) => (isActive ? 'nav-link is-active' : 'nav-link')}
          >
            账本
          </NavLink>
        </nav>
      ) : null}

      <div className="topbar-spacer" />

      {user ? (
        <div className="user-chip">
          <span className="user-chip-name">
            <span className="user-chip-label">当前用户 </span>
            <strong>{user.username}</strong>
          </span>
          <button type="button" className="btn btn-ghost" onClick={onLogout} disabled={loggingOut}>
            {loggingOut ? '退出中…' : '退出登录'}
          </button>
        </div>
      ) : null}
    </header>
  )
}
