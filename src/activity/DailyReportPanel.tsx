import { useCallback, useEffect, useRef, useState } from 'react'

import { summaryApi } from '../api/summary'
import type { DailyQuery, TriggerResult } from '../api/summary'
import { ApiError } from '../api/client'

/** 日报按 Asia/Shanghai 的自然日归属，默认看昨天（最近一个已结束的自然日）。 */
function yesterdayIso(): string {
  const now = new Date()
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

type View = 'loading' | 'missing' | 'generating' | 'failed' | 'stale' | 'ready' | 'error'

function viewOf(query: DailyQuery | null, error: string): View {
  if (error) return 'error'
  if (!query) return 'loading'
  if (query.state === 'ready' && query.report) return 'ready'
  if (query.report?.status === 'failed') return 'failed'
  if (query.report?.status === 'generating' || query.state === 'stale') return 'generating'
  return 'missing'
}

const VIEW_TEXT: Record<View, string> = {
  loading: '正在读取总结…',
  missing: '这一天的总结尚未生成。后台定时任务会在次日 00:05 自动生成，也可以手动补跑。',
  generating: '总结正在生成中，稍后刷新即可看到结果。',
  failed: '这一天的总结生成失败，修复后可以手动补跑。',
  stale: '总结还在生成或上次未完成，稍后刷新即可。',
  ready: '',
  error: '读取总结失败，请重试。',
}

interface Props {
  onMessage: (text: string, tone?: 'info' | 'error') => void
}

export default function DailyReportPanel({ onMessage }: Props) {
  const [date, setDate] = useState(() => yesterdayIso())
  const [query, setQuery] = useState<DailyQuery | null>(null)
  const [error, setError] = useState('')
  const [triggering, setTriggering] = useState(false)
  const pollRef = useRef<number | null>(null)

  const load = useCallback(
    async (target: string) => {
      setError('')
      try {
        const result = await summaryApi.getDaily(target)
        setQuery(result)
      } catch (err) {
        const message = err instanceof ApiError ? err.message : '读取失败'
        setError(message)
        setQuery(null)
      }
    },
    [],
  )

  const changeDate = useCallback(
    (next: string) => {
      setQuery(null)
      setDate(next)
    },
    [],
  )

  useEffect(() => {
    // eslint-disable-next-line react/set-state-in-effect
    void load(date)
  }, [date, load])

  // 未生成或生成中时简单轮询，不引入实时通信；成功/失败后停止
  useEffect(() => {
    if (pollRef.current !== null) {
      window.clearInterval(pollRef.current)
      pollRef.current = null
    }
    const view = viewOf(query, error)
    if (view === 'generating' || view === 'missing') {
      pollRef.current = window.setInterval(() => void load(date), 4000)
    }
    return () => {
      if (pollRef.current !== null) window.clearInterval(pollRef.current)
      pollRef.current = null
    }
  }, [query, error, load, date])

  const handleTrigger = useCallback(async () => {
    setTriggering(true)
    try {
      const result: TriggerResult = await summaryApi.trigger(date)
      onMessage(result.hint)
      await load(date)
    } catch (err) {
      const message = err instanceof ApiError ? err.message : '补跑失败'
      onMessage(message, 'error')
    } finally {
      setTriggering(false)
    }
  }, [date, load, onMessage])

  const view = viewOf(query, error)
  const report = query?.report ?? null
  const stats = report?.stats

  return (
    <section className="paper-card panel report-panel">
      <div className="report-head">
        <div>
          <h2 className="panel-title">每日活动总结</h2>
          <p className="panel-hint">后台自动生成，页面只读取已保存的结果。</p>
        </div>
        <input
          type="date"
          className="input report-date"
          value={date}
          onChange={(event) => changeDate(event.target.value)}
          aria-label="选择日报日期"
        />
      </div>

      {view !== 'ready' ? (
        <div className={`report-state report-state-${view}`} role="status">
          <span>{VIEW_TEXT[view]}</span>
          {view !== 'loading' && view !== 'generating' ? (
            <button
              type="button"
              className="btn-ghost"
              onClick={() => void load(date)}
            >
              刷新
            </button>
          ) : null}
          {view === 'missing' || view === 'failed' ? (
            <button
              type="button"
              className="btn-ghost"
              disabled={triggering}
              onClick={() => void handleTrigger()}
            >
              {triggering ? '提交中…' : '生成总结'}
            </button>
          ) : null}
        </div>
      ) : null}

      {view === 'failed' && report?.error_message ? (
        <p className="report-note report-failure-reason" role="note">
          失败原因：{report.error_message}
        </p>
      ) : null}

      {view === 'ready' && stats && report ? (
        <div className="report-body">
          {stats.has_records ? (
            <>
              <div className="report-stats">
                <div><span>计划</span><strong>{stats.planned}</strong></div>
                <div><span>完成</span><strong>{stats.completed}</strong></div>
                <div><span>跳过</span><strong>{stats.skipped}</strong></div>
                <div><span>未完成</span><strong>{stats.pending}</strong></div>
                <div><span>推迟操作</span><strong>{stats.postpone_operations}</strong></div>
              </div>
              <p className="report-note">推迟是操作次数，可能与完成数重叠，不计入活动总数。</p>
            </>
          ) : (
            <div className="report-state report-state-empty" role="status">
              <span>当天没有活动记录，数据不足。下面的说明不把「没有记录」当成「没有活动」或「久坐 0 分钟」。</span>
            </div>
          )}

          <div className="report-block">
            <h3>回顾</h3>
            <p>{report.review}</p>
          </div>
          <div className="report-block">
            <h3>调整建议</h3>
            <p>{report.advice}</p>
          </div>
          <div className="report-block report-sedentary">
            <h3>久坐情况</h3>
            <p>{report.sedentary_note || stats.sedentary_note}</p>
          </div>
          {report.error_message ? (
            <p className="report-note">失败原因：{report.error_message}</p>
          ) : null}
          <p className="report-foot">
            生成时间：{report.generated_at ? new Date(report.generated_at).toLocaleString() : '—'}
          </p>
        </div>
      ) : null}
    </section>
  )
}
