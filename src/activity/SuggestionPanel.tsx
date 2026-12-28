import { useState } from 'react'

import type { ActivityType, ManualPlanInput, Suggestion } from '../api/activity'
import { ACTIVITY_LABEL, ACTIVITY_TYPES, timeOf } from './constants'

interface Props {
  date: string
  target: number
  suggestion: Suggestion | null
  loading: boolean
  saving: boolean
  onRequest: () => void
  onConfirm: () => void
  onManual: (input: ManualPlanInput) => void
}

export default function SuggestionPanel({
  date,
  target,
  suggestion,
  loading,
  saving,
  onRequest,
  onConfirm,
  onManual,
}: Props) {
  const [type, setType] = useState<ActivityType>('walk')
  const [clock, setClock] = useState('15:00')
  const [title, setTitle] = useState(ACTIVITY_LABEL.walk)

  const handleTypeChange = (next: ActivityType) => {
    setType(next)
    setTitle(ACTIVITY_LABEL[next])
  }

  return (
    <div className="suggest-panel">
      <div className="suggest-head">
        <div>
          <h3 className="panel-title">安排建议</h3>
          <p className="panel-hint">
            按当前设置和已有安排算一份建议，只计算不保存；确认后才写入当天安排。
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={onRequest} disabled={loading}>
          {loading ? '计算中…' : `生成 ${target} 条建议`}
        </button>
      </div>

      {suggestion ? (
        suggestion.items.length > 0 ? (
          <div className="suggest-body">
            <ul className="suggest-list">
              {suggestion.items.map((item) => (
                <li key={item.scheduled_at} className="suggest-item">
                  <span className="suggest-time">{timeOf(item.scheduled_at)}</span>
                  <span className="suggest-title">{item.title}</span>
                  <span className="suggest-window">{item.window_label}</span>
                </li>
              ))}
            </ul>
            {suggestion.notes.map((note) => (
              <p key={note} className="suggest-note">
                {note}
              </p>
            ))}
            <button type="button" className="btn btn-primary" onClick={onConfirm} disabled={saving}>
              {saving ? '保存中…' : '采用这些建议'}
            </button>
          </div>
        ) : (
          <div className="suggest-empty">
            <p className="panel-hint">当前设置下排不出建议。</p>
            {suggestion.notes.map((note) => (
              <p key={note} className="suggest-note">
                {note}
              </p>
            ))}
          </div>
        )
      ) : null}

      <details className="manual-box">
        <summary>手动补一条</summary>
        <form
          className="manual-form"
          onSubmit={(event) => {
            event.preventDefault()
            onManual({
              activity_type: type,
              title: title.trim() || ACTIVITY_LABEL[type],
              description: `手动安排在 ${clock} 的${ACTIVITY_LABEL[type]}。`,
              // 后端按带偏移的 ISO 解析，这里补上 +08:00，与设置里的时区偏移一致
              scheduled_at: `${date}T${clock}:00+08:00`,
            })
          }}
        >
          <label className="field">
            <span className="field-label">时间</span>
            <input
              className="input"
              type="time"
              value={clock}
              onChange={(event) => setClock(event.target.value)}
              required
            />
          </label>
          <label className="field">
            <span className="field-label">活动</span>
            <select
              className="select"
              value={type}
              onChange={(event) => handleTypeChange(event.target.value as ActivityType)}
            >
              {ACTIVITY_TYPES.map((item) => (
                <option key={item} value={item}>
                  {ACTIVITY_LABEL[item]}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span className="field-label">标题</span>
            <input
              className="input"
              value={title}
              maxLength={40}
              onChange={(event) => setTitle(event.target.value)}
            />
          </label>
          <button type="submit" className="btn btn-ghost" disabled={saving}>
            添加
          </button>
        </form>
        <p className="panel-hint">
          时间落在免打扰或可活动时段之外，后端会拒绝并说明原因。
        </p>
      </details>
    </div>
  )
}
