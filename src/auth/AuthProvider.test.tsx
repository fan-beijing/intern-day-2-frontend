import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import ProtectedRoute from '../components/ProtectedRoute'
import { AuthProvider } from './AuthProvider'

function renderProtected() {
  return render(
    <MemoryRouter initialEntries={['/assistant']}>
      <AuthProvider>
        <Routes>
          <Route
            path="/assistant"
            element={
              <ProtectedRoute>
                <div>受保护内容</div>
              </ProtectedRoute>
            }
          />
          <Route path="/login" element={<div>登录页</div>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  )
}

describe('AuthProvider 启动校验', () => {
  beforeEach(() => {
    localStorage.clear()
    localStorage.setItem('xuelu.token', 'token-1')
  })

  afterEach(() => {
    localStorage.clear()
    vi.unstubAllGlobals()
  })

  it('网络不可达时保留登录态并显示重试，后端恢复后无需重新登录', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: 1, username: 'demo' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
    vi.stubGlobal('fetch', fetchMock)

    renderProtected()

    expect(await screen.findByText('暂时连不上服务')).toBeTruthy()
    expect(localStorage.getItem('xuelu.token')).toBe('token-1')

    fireEvent.click(screen.getByRole('button', { name: '重试' }))

    expect(await screen.findByText('受保护内容')).toBeTruthy()
  })

  it('后端返回 401 时清理本地令牌并回到登录页', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ detail: '登录状态已失效' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    )

    renderProtected()

    expect(await screen.findByText('登录页')).toBeTruthy()
    expect(localStorage.getItem('xuelu.token')).toBeNull()
  })
})
