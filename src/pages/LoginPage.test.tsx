import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AuthProvider } from '../auth/AuthProvider'
import LoginPage from './LoginPage'

function renderLogin() {
  return render(
    <MemoryRouter>
      <AuthProvider>
        <LoginPage />
      </AuthProvider>
    </MemoryRouter>,
  )
}

describe('LoginPage 移动端表单', () => {
  beforeEach(() => {
    // jsdom 没有实现 scrollIntoView，用空实现替代
    Element.prototype.scrollIntoView = vi.fn()
  })

  afterEach(() => {
    localStorage.clear()
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('空表单提交时显示校验提示且不发送请求', () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    renderLogin()
    fireEvent.click(screen.getByRole('button', { name: '登录' }))

    expect(screen.getByText('请输入账号和密码')).toBeTruthy()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('重新输入后清除旧的校验提示', () => {
    renderLogin()
    fireEvent.click(screen.getByRole('button', { name: '登录' }))
    expect(screen.getByText('请输入账号和密码')).toBeTruthy()

    fireEvent.change(screen.getByPlaceholderText('演示账号，例如 demo'), {
      target: { value: 'demo' },
    })

    expect(screen.queryByText('请输入账号和密码')).toBeNull()
  })

  it('输入框聚焦后滚动到可见区域，避免被软键盘遮挡', () => {
    vi.useFakeTimers()
    const scrollIntoView = vi.fn()
    Element.prototype.scrollIntoView = scrollIntoView

    renderLogin()
    fireEvent.focus(screen.getByPlaceholderText('后端 .env 中设置的练习密码'))
    vi.advanceTimersByTime(300)

    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'center', behavior: 'smooth' })
  })
})
