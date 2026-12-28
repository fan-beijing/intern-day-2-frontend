import { useEffect, useState } from 'react'

import type { ActivitySettings, PostponePolicy, SettingsInput } from '../api/activity'

const POSTPONE_OPTIONS: { value: PostponePolicy; label: string; hint: string }[] = [
  {
    value: 'next_slot',
    label: '顺延到当天下一可用时段',
    hint: '当天排满时提示你改成「今天不方便」。',
  },
  {
    value: 'next_day',
    label: '留到第二天',
    hint: '当天排满时自动挪到次日第一个空位，并说明原因。',
  },
]

interface Props {
  settings: ActivitySettings
  saving: boolean
  onSave: (input: SettingsInput) => void
}

function toInput(settings: ActivitySettings): SettingsInput {
  const { updated_at: _updated, windows: _windows, ...rest } = settings
  return rest
}

export default function SettingsPanel({ settings, saving, onSave }: Props) {
  const [form, setForm] = useState<SettingsInput>(() => toInput(settings))

  // 保存成功后后端会返回最新设置（例如 windows 重新计算），这里同步回表单
  useEffect(() => {
    // eslint-disable-next-line react/set-state-in-effect
    setForm(toInput(settings))
  }, [settings])

  const update = <K extends keyof SettingsInput>(key: K, value: SettingsInput[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  return (
    <form
      className="settings-form"
      onSubmit={(event) => {
        event.preventDefault()
        onSave(form)
      }}
    >
      <div className="settings-grid">
        <label className="field">
          <span className="field-label">工作开始</span>
          <input
            className="input"
            type="time"
            value={form.work_start}
            onChange={(event) => update('work_start', event.target.value)}
          />
        </label>
        <label className="field">
          <span className="field-label">工作结束</span>
          <input
            className="input"
            type="time"
            value={form.work_end}
            onChange={(event) => update('work_end', event.target.value)}
          />
        </label>

        <label className="field field-wide">
          <span className="field-label">上午可活动</span>
          <div className="time-pair">
            <input
              className="input"
              type="time"
              value={form.morning_start}
              onChange={(event) => update('morning_start', event.target.value)}
            />
            <span aria-hidden="true">—</span>
            <input
              className="input"
              type="time"
              value={form.morning_end}
              onChange={(event) => update('morning_end', event.target.value)}
            />
          </div>
        </label>

        <label className="field field-wide">
          <span className="field-label">下午可活动</span>
          <div className="time-pair">
            <input
              className="input"
              type="time"
              value={form.afternoon_start}
              onChange={(event) => update('afternoon_start', event.target.value)}
            />
            <span aria-hidden="true">—</span>
            <input
              className="input"
              type="time"
              value={form.afternoon_end}
              onChange={(event) => update('afternoon_end', event.target.value)}
            />
          </div>
        </label>

        <label className="field">
          <span className="field-label">每天安排次数</span>
          <input
            className="input"
            type="number"
            min={1}
            max={12}
            value={form.daily_target}
            onChange={(event) => update('daily_target', Number(event.target.value) || 1)}
          />
        </label>

        <label className="field">
          <span className="field-label">免打扰开始</span>
          <input
            className="input"
            type="time"
            value={form.quiet_start}
            onChange={(event) => update('quiet_start', event.target.value)}
          />
        </label>
        <label className="field">
          <span className="field-label">免打扰结束</span>
          <input
            className="input"
            type="time"
            value={form.quiet_end}
            onChange={(event) => update('quiet_end', event.target.value)}
          />
        </label>
        <label className="field field-inline">
          <input
            type="checkbox"
            checked={form.quiet_enabled}
            onChange={(event) => update('quiet_enabled', event.target.checked)}
          />
          <span>启用免打扰时段</span>
        </label>
      </div>

      <fieldset className="settings-group">
        <legend>提醒偏好</legend>
        <label className="check-row">
          <input
            type="checkbox"
            checked={form.reminders_enabled}
            onChange={(event) => update('reminders_enabled', event.target.checked)}
          />
          <span>在页面内提示待处理活动（不会发送短信或系统通知）</span>
        </label>
        <label className="check-row">
          <input
            type="checkbox"
            checked={form.remind_during_work}
            onChange={(event) => update('remind_during_work', event.target.checked)}
            disabled={!form.reminders_enabled}
          />
          <span>允许在工作时段内提醒</span>
        </label>

        <div className="field">
          <span className="field-label">推迟后的默认处理</span>
          <div className="radio-stack">
            {POSTPONE_OPTIONS.map((option) => (
              <label key={option.value} className="radio-row">
                <input
                  type="radio"
                  name="postpone_policy"
                  value={option.value}
                  checked={form.postpone_policy === option.value}
                  onChange={() => update('postpone_policy', option.value)}
                />
                <span>
                  {option.label}
                  <em className="radio-hint">{option.hint}</em>
                </span>
              </label>
            ))}
          </div>
        </div>
      </fieldset>

      <div className="settings-foot">
        <p className="panel-hint">
          可活动时段必须落在工作时段内，上下午不能重叠；免打扰时段内的安排会被后端拒绝。
        </p>
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? '保存中…' : '保存设置'}
        </button>
      </div>
    </form>
  )
}
