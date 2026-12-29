import { useCallback, useState } from 'react'

import { CopilotChat, CopilotKitProvider } from '@copilotkit/react-core/v2'
import '@copilotkit/react-ui/v2/styles.css'

import { getToken } from '../api/client'
import { newUuid } from '../utils/id'
import { RUNTIME_URL, hasConfiguredRuntime, isNativeApp } from '../api/runtime'

/** 必须与 Runtime 注册的键一致（server/runtime.mjs 的 ACTIVITY_AGENT_ID）。 */
const AGENT_ID = 'sedentary-activity-assistant'

/** 网页端同源代理到 Runtime；Android App 需通过 VITE_RUNTIME_URL 配置开发机地址。 */
const runtimeUnavailable = isNativeApp && !hasConfiguredRuntime

type AgentErrorKind = 'auth' | 'runtime' | 'network'

interface AgentErrorState {
  kind: AgentErrorKind
  message: string
}

/**
 * 与账房助手同一套分类原则：只输出稳定文案，不回显框架原始 message
 * （可能含后端地址、堆栈片段）。onError 只在运行期失败时触发，
 * 因此兜底归为 runtime 并给出重试入口。
 */
function classifyError(error: Error | undefined): AgentErrorState {
  const raw = error?.message ?? ''
  const code = String((error as { code?: string } | undefined)?.code ?? '')

  if (/401|unauthor|登录|凭证/i.test(raw) || /UNAUTHORIZED/i.test(code)) {
    return { kind: 'auth', message: '登录状态已失效，请重新登录后再使用助手。' }
  }
  if (/network|fetch|econn|网络|连接/i.test(raw)) {
    return { kind: 'network', message: '连接中断，请检查网络后重试。' }
  }
  return {
    kind: 'runtime',
    message: '助手这轮没能完成回复（模型或服务暂时不可用）。安排数据没有改动，请重试。',
  }
}

export default function AssistantAgent() {
  const [threadId, setThreadId] = useState(() => newUuid())
  const [agentError, setAgentError] = useState<AgentErrorState | null>(null)

  // 每次请求现取令牌，退出登录后这里拿不到值，请求会被后端拒绝
  const headers = useCallback(() => {
    const token = getToken()
    return token ? { Authorization: `Bearer ${token}` } : {}
  }, [])

  const handleError = useCallback((event: { error: Error }) => {
    setAgentError(classifyError(event.error))
  }, [])

  const resetChat = useCallback(() => {
    setAgentError(null)
    setThreadId(newUuid())
  }, [])

  return (
    <section className="paper-card panel agent-panel">
      <div className="agent-panel-head">
        <div>
          <h2 className="panel-title">和助手聊聊今天怎么安排</h2>
          <p className="panel-hint">
            助手只读取你的设置和当天安排，给出建议；保存需要你在上面点按钮确认。
          </p>
        </div>
        {runtimeUnavailable ? null : (
          <button type="button" className="btn-ghost" onClick={resetChat}>
            新建对话
          </button>
        )}
      </div>

      {agentError ? (
        <div className="agent-error" role="alert">
          <span>{agentError.message}</span>
          {agentError.kind !== 'auth' ? (
            <button type="button" className="btn-ghost agent-retry" onClick={resetChat}>
              重试
            </button>
          ) : null}
        </div>
      ) : null}

      {runtimeUnavailable ? (
        <div className="agent-offline-note" role="note">
          Android 安装包不内置对话所需的 Runtime 服务，请在网页端使用对话助手；活动安排、日报和设置不受影响。
        </div>
      ) : (
        <div className="agent-chat">
          <CopilotKitProvider
            runtimeUrl={RUNTIME_URL}
            headers={headers}
            onError={handleError}
            useSingleEndpoint
            enableInspector={false}
          >
            <CopilotChat
              agentId={AGENT_ID}
              threadId={threadId}
              labels={{
                chatInputPlaceholder: '例如「下午比较忙，今天只安排两次」',
              }}
            />
          </CopilotKitProvider>
        </div>
      )}
    </section>
  )
}
