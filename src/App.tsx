import { useEffect } from 'react'
import { App as CapacitorApp } from '@capacitor/app'
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'

import { isNativeApp } from './api/runtime'
import { resolveBackAction } from './native/back'

import { AuthProvider } from './auth/AuthProvider'
import ProtectedRoute from './components/ProtectedRoute'
import Scene from './components/Scene'
import AssistantPage from './pages/AssistantPage'
import LedgerPage from './pages/LedgerPage'
import LoginPage from './pages/LoginPage'

/** Android 返回键：账本页回到活动页，其余顶层页面最小化而不是直接退出 */
function AndroidBackHandler() {
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => {
    if (!isNativeApp) return
    let disposed = false
    let remove: (() => void) | undefined

    void CapacitorApp.addListener('backButton', () => {
      const action = resolveBackAction(location.pathname)
      if (action.type === 'navigate') {
        navigate(action.to)
      } else {
        void CapacitorApp.minimizeApp()
      }
    }).then((handle) => {
      if (disposed) handle.remove()
      else remove = () => handle.remove()
    })

    return () => {
      disposed = true
      remove?.()
    }
  }, [location.pathname, navigate])

  return null
}

export default function App() {
  return (
    <BrowserRouter>
      <AndroidBackHandler />
      <AuthProvider>
        <Scene />
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/ledger"
            element={
              <ProtectedRoute>
                <LedgerPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/assistant"
            element={
              <ProtectedRoute>
                <AssistantPage />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/assistant" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}
