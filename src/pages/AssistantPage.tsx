import { useCallback, useEffect, useMemo, useState } from 'react'

import { activityApi } from '../api/activity'
import type {
  ActivityPlan,
  DayData,
  ManualPlanInput,
  SettingsInput,
  Suggestion,
  WeekData,
} from '../api/activity'
import { ApiError } from '../api/client'
import AssistantAgent from '../activity/AssistantAgent'
import DailyReportPanel from '../activity/DailyReportPanel'
import { timeOf } from '../activity/constants'
import PlanList from '../activity/PlanList'
import SettingsPanel from '../activity/SettingsPanel'
import TemplatePanel from '../activity/TemplatePanel'
import SuggestionPanel from '../activity/SuggestionPanel'
import WeekPanel from '../activity/WeekPanel'
import { useAuth } from '../auth/useAuth'
import Toast from '../components/Toast'
import TopBar from '../components/TopBar'

interface ToastState {
  id: number
  text: string
  tone: 'info' | 'error'
}

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

/** 用本地日期拼 YYYY-MM-DD：后端的「今天」也是按本地墙上时间算的。 */
function todayIso(): string {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

function humanDay(iso: string): string {
  const date = new Date(`${iso}T00:00:00`)
  return `${date.getFullYear()} 年 ${date.getMonth() + 1} 月 ${date.getDate()} 日 ${WEEKDAYS[date.getDay()]}`
}

export default function AssistantPage() {
  const { user, logout } = useAuth()
  const today = useMemo(() => todayIso(), [])

  const [day, setDay] = useState<DayData | null>(null)
  const [week, setWeek] = useState<WeekData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [busyId, setBusyId] = useState<number | null>(null)
  const [generating, setGenerating] = useState(false)
  const [savingSettings, setSavingSettings] = useState(false)

  const [suggestion, setSuggestion] = useState<Suggestion | null>(null)
  const [suggesting, setSuggesting] = useState(false)
  const [savingSuggestion, setSavingSuggestion] = useState(false)

  const [reminderMuted, setReminderMuted] = useState(false)
  const [toast, setToast] = useState<ToastState | null>(null)
  const [loggingOut, setLoggingOut] = useState(false)

  const pushToast = useCallback((text: string, tone: 'info' | 'error' = 'info') => {
    setToast({ id: Date.now(), text, tone })
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [dayData, weekData] = await Promise.all([
        activityApi.getDay(today),
        activityApi.getWeek(today),
      ])
      setDay(dayData)
      setWeek(weekData)
    } catch (err) {
      setDay(null)
      setWeek(null)
      setError(err instanceof ApiError ? err.message : '加载活动安排失败，请稍后重试')
    } finally {
      setLoading(false)
    }
  }, [today])

  useEffect(() => {
    // eslint-disable-next-line react/set-state-in-effect
    void load()
  }, [load])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 3000)
    return () => clearTimeout(timer)
  }, [toast])

  /** 统一的失败提示：409 的业务原因（免打扰、时段外）直接展示给用户。 */
  const reportError = useCallback(
    (err: unknown, fallback: string) => {
      pushToast(err instanceof ApiError ? err.message : fallback, 'error')
    },
    [pushToast],
  )

  const handleComplete = useCallback(
    async (plan: ActivityPlan) => {
      setBusyId(plan.id)
      try {
        await activityApi.complete(plan.id)
        pushToast(`「${plan.title}」已完成`)
        await load()
      } catch (err) {
        reportError(err, '标记完成失败，请稍后重试')
      } finally {
        setBusyId(null)
      }
    },
    [load, pushToast, reportError],
  )

  const handlePostpone = useCallback(
    async (plan: ActivityPlan) => {
      setBusyId(plan.id)
      try {
        const result = await activityApi.postpone(plan.id)
        pushToast(
          result.note ?? `「${plan.title}」已推迟到 ${timeOf(result.plan.scheduled_at)}`,
        )
        await load()
      } catch (err) {
        reportError(err, '推迟失败，请稍后重试')
      } finally {
        setBusyId(null)
      }
    },
    [load, pushToast, reportError],
  )

  const handleSkip = useCallback(
    async (plan: ActivityPlan) => {
      setBusyId(plan.id)
      try {
        await activityApi.skip(plan.id, '今天不方便')
        pushToast(`「${plan.title}」今天不再安排`)
        await load()
      } catch (err) {
        reportError(err, '跳过失败，请稍后重试')
      } finally {
        setBusyId(null)
      }
    },
    [load, pushToast, reportError],
  )

  const handleGenerate = useCallback(async () => {
    setGenerating(true)
    try {
      const result = await activityApi.generate(today)
      if (result.created > 0) {
        pushToast(`已按设置安排 ${result.created} 条活动`)
      } else {
        pushToast(result.notes[0] ?? '今天已有安排，没有重复生成')
      }
      await load()
    } catch (err) {
      reportError(err, '生成安排失败，请稍后重试')
    } finally {
      setGenerating(false)
    }
  }, [load, pushToast, reportError, today])

  const handleSaveSettings = useCallback(
    async (input: SettingsInput) => {
      setSavingSettings(true)
      try {
        await activityApi.saveSettings(input)
        pushToast('设置已保存')
        // 设置变化会影响可活动时段，重新拉一次当天安排与建议
        setSuggestion(null)
        await load()
      } catch (err) {
        reportError(err, '保存设置失败，请检查填写内容')
      } finally {
        setSavingSettings(false)
      }
    },
    [load, pushToast, reportError],
  )

  const handleRequestSuggestion = useCallback(async () => {
    setSuggesting(true)
    try {
      const result = await activityApi.getSuggestion(today, day?.settings.daily_target)
      setSuggestion(result)
      if (result.items.length === 0) {
        pushToast(result.notes[0] ?? '当前设置下排不出建议', 'error')
      }
    } catch (err) {
      reportError(err, '生成建议失败，请稍后重试')
    } finally {
      setSuggesting(false)
    }
  }, [day, pushToast, reportError, today])

  const handleConfirmSuggestion = useCallback(async () => {
    if (!suggestion || suggestion.items.length === 0) return
    setSavingSuggestion(true)
    try {
      const result = await activityApi.savePlans(
        today,
        'agent',
        suggestion.items.map((item) => ({
          activity_type: item.activity_type,
          title: item.title,
          description: item.description,
          scheduled_at: item.scheduled_at,
        })),
      )
      pushToast(`已保存 ${result.created} 条建议`)
      setSuggestion(null)
      await load()
    } catch (err) {
      reportError(err, '保存建议失败，请稍后重试')
    } finally {
      setSavingSuggestion(false)
    }
  }, [load, pushToast, reportError, suggestion, today])

  const handleManual = useCallback(
    async (input: ManualPlanInput) => {
      setSavingSuggestion(true)
      try {
        await activityApi.savePlans(today, 'manual', [input])
        pushToast('已添加一条安排')
        await load()
      } catch (err) {
        reportError(err, '添加失败，请检查时间是否在可活动时段内')
      } finally {
        setSavingSuggestion(false)
      }
    },
    [load, pushToast, reportError, today],
  )

  const handleLogout = useCallback(async () => {
    setLoggingOut(true)
    await logout()
  }, [logout])

  const stats = day?.stats
  const doneRatio = stats && stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0

  return (
    <div className="shell">
      <TopBar user={user} onLogout={handleLogout} loggingOut={loggingOut} />

      <main className="page">
        <div className="page-head">
          <div>
            <h1 className="page-title">工作间隙活动</h1>
            <p className="page-desc">
              {humanDay(today)} · 活动安排与完成情况都由后端保存，刷新后仍然存在
            </p>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => void handleGenerate()}
            disabled={generating || loading}
          >
            {generating ? '生成中…' : '生成今日安排'}
          </button>
        </div>

        {day?.reminder_due && !reminderMuted ? (
          <div className="reminder-bar" role="status">
            <span className="reminder-mark" aria-hidden="true">
              提醒
            </span>
            <span>{day.reminder_text}</span>
            <button
              type="button"
              className="btn-ghost reminder-close"
              onClick={() => setReminderMuted(true)}
            >
              知道了
            </button>
          </div>
        ) : null}

        {error ? (
          <div className="agent-error" role="alert">
            <span>{error}</span>
            <button type="button" className="btn-ghost agent-retry" onClick={() => void load()}>
              重试
            </button>
          </div>
        ) : null}

        <div className="assistant-grid">
          <div className="assistant-col">
            <section className="paper-card panel">
              <div className="panel-head-row">
                <div>
                  <h2 className="panel-title">今日安排</h2>
                  <p className="panel-hint">
                    {loading
                      ? '正在读取今天的安排…'
                      : stats
                        ? `共 ${stats.total} 条，已完成 ${stats.completed} 条（${doneRatio}%），待执行 ${stats.planned + stats.postponed} 条，跳过 ${stats.skipped} 条`
                        : '暂无数据'}
                  </p>
                </div>
                {stats && stats.total > 0 ? (
                  <span className="plan-progress" aria-hidden="true">
                    {stats.completed}/{stats.total}
                  </span>
                ) : null}
              </div>

              {loading ? (
                <div className="skeleton-stack" aria-hidden="true">
                  <div className="skeleton-row" />
                  <div className="skeleton-row" />
                  <div className="skeleton-row" />
                </div>
              ) : (
                <PlanList
                  plans={day?.plans ?? []}
                  busyId={busyId}
                  onComplete={(plan) => void handleComplete(plan)}
                  onPostpone={(plan) => void handlePostpone(plan)}
                  onSkip={(plan) => void handleSkip(plan)}
                />
              )}
            </section>

            <section className="paper-card panel">
              <SuggestionPanel
                date={today}
                target={day?.settings.daily_target ?? 3}
                suggestion={suggestion}
                loading={suggesting}
                saving={savingSuggestion}
                onRequest={() => void handleRequestSuggestion()}
                onConfirm={() => void handleConfirmSuggestion()}
                onManual={(input) => void handleManual(input)}
              />
            </section>

            <section className="paper-card panel">
              <TemplatePanel date={today} onAdded={load} onMessage={pushToast} />
            </section>
          </div>

          <div className="assistant-col assistant-side">
            <DailyReportPanel onMessage={pushToast} />

            <section className="paper-card panel">
              <h2 className="panel-title">本周完成情况</h2>
              <WeekPanel week={week} loading={loading} />
            </section>

            <section className="paper-card panel">
              <h2 className="panel-title">时间与提醒设置</h2>
              <p className="panel-hint">
                这些时间只影响安排与提示，不构成任何健康建议；可以按自己的节奏随时调整。
              </p>
              {day ? (
                <SettingsPanel
                  settings={day.settings}
                  saving={savingSettings}
                  onSave={(input) => void handleSaveSettings(input)}
                />
              ) : (
                <div className="skeleton-stack" aria-hidden="true">
                  <div className="skeleton-row" />
                  <div className="skeleton-row" />
                </div>
              )}
            </section>
          </div>
        </div>

        <AssistantAgent />
      </main>

      {toast ? <Toast key={toast.id} text={toast.text} tone={toast.tone} /> : null}
    </div>
  )
}
