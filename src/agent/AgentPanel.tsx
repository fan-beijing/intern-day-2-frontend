import { useCallback, useState } from 'react'

import { CopilotChat, CopilotKitProvider } from '@copilotkit/react-core/v2'
import '@copilotkit/react-ui/v2/styles.css'

import { getToken } from '../api/client'
import { newUuid } from '../utils/id'
import { RUNTIME_URL, hasConfiguredRuntime, isNativeApp } from '../api/runtime'

/** 必须与 Runtime 里注册的 agent 键一致（server/runtime.mjs 的 AGENT_ID）。 */
const AGENT_ID = 'xuelu-ledger-assistant'

/**
 * 网页端 Runtime 与页面同源（Vite 代理）；Android App 没有代理，
 * 需要在构建时通过 VITE_RUNTIME_URL 指向开发机的 Runtime，否则给出明确说明。
 */
const runtimeUnavailable = isNativeApp && !hasConfiguredRuntime

type AgentErrorKind = 'auth' | 'runtime' | 'network'

interface AgentErrorState {
  kind: AgentErrorKind
  message: string
}

/**
 * 把 CopilotKit 抛出的错误归类成面向用户的稳定文案。
 *
 * 第四天优化点：事件流内的失败（AG-UI RUN_ERROR，HTTP 仍是 200）和请求阶段的
 * HTTP 401 是两条完全不同的路径，但旧实现除了 401 之外一律显示「助手暂时无法回复」，
 * 既不说明原因也没有重试入口。这里：
 *   - 只按错误码/关键词分类，绝不把原始 error.message 直接渲染出来
 *     （它可能包含后端堆栈、服务端地址或模型密钥相关片段）；
 *   - onError 本身只在运行期失败时触发，因此兜底按 runtime 处理，而不是笼统的 unknown；
 *   - 每类错误给出可操作的下一步，并提供重试按钮。
 */
function classifyError(error: Error | undefined): AgentErrorState {
  const raw = error?.message ?? ''
  const code = String((error as { code?: string } | undefined)?.code ?? '')

  if (/401|unauthor|登录|凭证/i.test(raw) || /UNAUTHORIZED/i.test(code)) {
    return {
      kind: 'auth',
      message: '登录状态已失效，请重新登录后再使用助手。',
    }
  }
  // 运行期错误（模型失败、工具异常）在 SSE 流里以 RUN_ERROR 到达，
  // CopilotKit 会通过 onError 回调统一抛上来（覆盖 runtime/agent/tool 三类错误）。
  if (/run.?error|agent|tool|模型|服务|timeout|超时/i.test(raw) || /AGENT|TOOL|RUNTIME/i.test(code)) {
    return {
      kind: 'runtime',
      message: '助手这轮没能完成回复（模型或服务暂时不可用）。账目数据没有改动，请重试。',
    }
  }
  if (/network|fetch|econn|网络|连接/i.test(raw)) {
    return {
      kind: 'network',
      message: '连接中断，请检查网络后重试。',
    }
  }
  // onError 只在 CopilotKit 捕获到运行期错误时触发（runtime / agent / tool /
  // AG-UI RUN_ERROR）。这类错误的原始 message 是框架内部文本，不稳定，
  // 所以兜底按 runtime 归类，给出可操作的重试指引；不再用笼统的 unknown 文案。
  return {
    kind: 'runtime',
    message: '助手这轮没能完成回复（模型或服务暂时不可用）。账目数据没有改动，请重试。',
  }
}

export default function AgentPanel() {
  const [threadId, setThreadId] = useState(() => newUuid())
  const [agentError, setAgentError] = useState<AgentErrorState | null>(null)

  // 每次请求现取令牌：退出登录后这里拿不到值，后续请求会因缺少 Authorization 被拒。
  const headers = useCallback(() => {
    const token = getToken()
    return token ? { Authorization: `Bearer ${token}` } : {}
  }, [])

  const handleError = useCallback((event: { error: Error }) => {
    // 只保存分类后的安全文案，不保留原始错误信息（避免堆栈/密钥片段进入 DOM）。
    setAgentError(classifyError(event.error))
  }, [])

  const resetChat = useCallback(() => {
    setAgentError(null)
    // 换一个 threadId 开启全新会话，避免失败运行的残留状态影响下一次提问。
    setThreadId(newUuid())
  }, [])

  return (
    <section className="paper-card panel agent-panel">
      <div className="agent-panel-head">
        <div>
          <h2 className="panel-title">雪庐小账房</h2>
          <p className="panel-hint">
            只会查询你本人的月度汇总，不会改动账目；回答由后端 Agent 流式返回。
          </p>
        </div>
        {runtimeUnavailable ? null : (
          <button
            type="button"
            className="btn-ghost"
            onClick={resetChat}
          >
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
          Android 安装包不内置对话所需的 Runtime 服务，请在网页端使用记账助手；账目查看不受影响。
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
                chatInputPlaceholder: '问我这个月的收支，例如「11 月花了多少」',
              }}
            />
          </CopilotKitProvider>
        </div>
      )}
    </section>
  )
}
