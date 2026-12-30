import type { ActivityPlan, ActivityStatus } from '../api/activity'
import { timeOf } from './constants'

const STATUS_LABEL: Record<ActivityStatus, string> = {
  planned: '待执行',
  postponed: '已推迟',
  completed: '已完成',
  skipped: '今天不方便',
}

const SOURCE_LABEL: Record<ActivityPlan['source'], string> = {
  rule: '按设置生成',
  agent: '采纳助手建议',
  manual: '手动添加',
  template: '来自模板',
}

interface Props {
  plans: ActivityPlan[]
  busyId: number | null
  onComplete: (plan: ActivityPlan) => void
  onPostpone: (plan: ActivityPlan) => void
  onSkip: (plan: ActivityPlan) => void
}

export default function PlanList({ plans, busyId, onComplete, onPostpone, onSkip }: Props) {
  if (plans.length === 0) {
    return (
      <div className="state">
        <span className="state-mark" aria-hidden="true">
          空
        </span>
        <p className="state-title">今天还没有安排</p>
        <p className="state-desc">
          点右上角「生成今日安排」按当前设置排一次，或用下面的表单手动补一条。
        </p>
      </div>
    )
  }

  return (
    <ul className="plan-list">
      {plans.map((plan) => {
        const busy = busyId === plan.id
        return (
          <li key={plan.id} className={`plan-row is-${plan.status}`}>
            <div className="plan-time">
              <span className="plan-clock">{timeOf(plan.scheduled_at)}</span>
              <span className={`plan-status status-${plan.status}`}>{STATUS_LABEL[plan.status]}</span>
            </div>

            <div className="plan-main">
              <div className="plan-head">
                <h3 className="plan-title">{plan.title}</h3>
                <span className="plan-source">{SOURCE_LABEL[plan.source]}</span>
              </div>
              <p className="plan-desc">{plan.description}</p>
              <p className="plan-meta">
                {plan.postpone_count > 0
                  ? `已推迟 ${plan.postpone_count} 次${
                      plan.postponed_from ? `，原定 ${timeOf(plan.postponed_from)}` : ''
                    }`
                  : null}
                {plan.skip_reason ? `跳过原因：${plan.skip_reason}` : null}
              </p>
            </div>

            <div className="plan-actions">
              <button
                type="button"
                className="btn btn-primary plan-btn"
                disabled={busy || !plan.can_complete}
                onClick={() => onComplete(plan)}
              >
                完成
              </button>
              <button
                type="button"
                className="btn btn-ghost plan-btn"
                disabled={busy || !plan.can_postpone}
                onClick={() => onPostpone(plan)}
              >
                推迟
              </button>
              <button
                type="button"
                className="btn btn-ghost plan-btn"
                disabled={busy || !plan.can_skip}
                onClick={() => onSkip(plan)}
              >
                今天不方便
              </button>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
