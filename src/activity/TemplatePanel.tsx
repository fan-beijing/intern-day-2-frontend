import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'

import { activityApi } from '../api/activity'
import type { ActivityTemplate, ActivityType, TemplateInput } from '../api/activity'
import { ApiError } from '../api/client'
import { ACTIVITY_LABEL, ACTIVITY_TYPES } from './constants'

interface Props {
  /** 当天日期 YYYY-MM-DD，用作“用模板添加”的默认日期 */
  date: string
  /** 添加活动成功后刷新今日安排与周统计 */
  onAdded: () => Promise<void> | void
  onMessage: (text: string, tone?: 'info' | 'error') => void
}

function errorText(err: unknown, fallback: string): string {
  return err instanceof ApiError ? err.message : fallback
}

export default function TemplatePanel({ date, onAdded, onMessage }: Props) {
  const [templates, setTemplates] = useState<ActivityTemplate[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  // 新增 / 编辑表单
  const [editingId, setEditingId] = useState<number | null>(null)
  const [title, setTitle] = useState('')
  const [activityType, setActivityType] = useState<ActivityType>('stretch')
  const [durationText, setDurationText] = useState('')
  const [description, setDescription] = useState('')
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  // 从模板添加活动
  const [selectedId, setSelectedId] = useState('')
  const [addDate, setAddDate] = useState(date)
  const [addTime, setAddTime] = useState('15:00')
  const [adding, setAdding] = useState(false)
  const [addError, setAddError] = useState('')
  const [archivingId, setArchivingId] = useState<number | null>(null)

  const loadTemplates = useCallback(async () => {
    setLoading(true)
    setLoadError('')
    try {
      const rows = await activityApi.listTemplates()
      setTemplates(rows)
      // 选中的模板被归档或列表为空时，自动回退到第一条可用模板
      setSelectedId((prev) => {
        if (prev && rows.some((row) => String(row.id) === prev)) return prev
        return rows.length > 0 ? String(rows[0].id) : ''
      })
    } catch (err) {
      setTemplates([])
      setLoadError(errorText(err, '读取活动模板失败，请稍后重试'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react/set-state-in-effect
    void loadTemplates()
  }, [loadTemplates])

  useEffect(() => {
    // eslint-disable-next-line react/set-state-in-effect
    setAddDate(date)
  }, [date])

  const resetForm = useCallback(() => {
    setEditingId(null)
    setTitle('')
    setActivityType('stretch')
    setDurationText('')
    setDescription('')
    setFormError('')
  }, [])

  const startEdit = (row: ActivityTemplate) => {
    setEditingId(row.id)
    setTitle(row.title)
    setActivityType(row.activity_type)
    setDurationText(row.duration_minutes == null ? '' : String(row.duration_minutes))
    setDescription(row.description)
    setFormError('')
  }

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (saving) return

    const trimmedTitle = title.trim()
    if (!trimmedTitle) {
      setFormError('请填写活动名称')
      return
    }
    let duration: number | null = null
    if (durationText.trim()) {
      const parsed = Number(durationText)
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > 120) {
        setFormError('建议时长应为 1–120 之间的整数，或留空')
        return
      }
      duration = parsed
    }

    const payload: TemplateInput = {
      activity_type: activityType,
      title: trimmedTitle,
      description: description.trim(),
      duration_minutes: duration,
    }

    setSaving(true)
    setFormError('')
    try {
      if (editingId !== null) {
        await activityApi.updateTemplate(editingId, payload)
        onMessage(`模板「${trimmedTitle}」已更新`)
      } else {
        await activityApi.createTemplate(payload)
        onMessage(`模板「${trimmedTitle}」已保存`)
      }
      resetForm()
      await loadTemplates()
    } catch (err) {
      setFormError(errorText(err, '保存模板失败，请稍后重试'))
    } finally {
      setSaving(false)
    }
  }

  const handleArchive = async (row: ActivityTemplate) => {
    if (archivingId !== null) return
    setArchivingId(row.id)
    setAddError('')
    try {
      await activityApi.archiveTemplate(row.id)
      onMessage(`模板「${row.title}」已归档，已创建的活动不受影响`)
      if (editingId === row.id) resetForm()
      await loadTemplates()
    } catch (err) {
      onMessage(errorText(err, '归档模板失败，请稍后重试'), 'error')
    } finally {
      setArchivingId(null)
    }
  }

  const handleAdd = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (adding) return

    const templateId = Number(selectedId)
    if (!templateId) {
      setAddError('请先选择一条未归档的模板')
      return
    }
    if (!addDate || !addTime) {
      setAddError('请选择日期和时间')
      return
    }

    setAdding(true)
    setAddError('')
    try {
      // 与手动补一条一致：后端按 +08:00 的墙上时间解析
      const plan = await activityApi.createFromTemplate(
        templateId,
        `${addDate}T${addTime}:00+08:00`,
      )
      onMessage(`已按模板添加「${plan.title}」到 ${addDate} ${addTime}`)
      await onAdded()
    } catch (err) {
      setAddError(errorText(err, '添加活动失败，请检查时间或稍后重试'))
    } finally {
      setAdding(false)
    }
  }

  return (
    <div className="template-panel">
      <div>
        <h3 className="panel-title">我的活动模板</h3>
        <p className="panel-hint">
          保存常用活动，安排当天计划时直接选用。模板只属于当前账号，归档后不再可选；已创建的活动保留不变。
        </p>
      </div>

      <form className="template-form" onSubmit={handleSave} noValidate>
        <label className="field template-name">
          <span className="field-label">活动名称</span>
          <input
            className="input"
            value={title}
            maxLength={40}
            placeholder="例如：起身接水"
            onChange={(event) => {
              setTitle(event.target.value)
              if (formError) setFormError('')
            }}
          />
        </label>

        <label className="field">
          <span className="field-label">类型</span>
          <select
            className="select"
            value={activityType}
            onChange={(event) => setActivityType(event.target.value as ActivityType)}
          >
            {ACTIVITY_TYPES.map((item) => (
              <option key={item} value={item}>
                {ACTIVITY_LABEL[item]}
              </option>
            ))}
          </select>
        </label>

        <label className="field">
          <span className="field-label">建议时长（分钟，可留空）</span>
          <input
            className="input"
            type="number"
            inputMode="numeric"
            min={1}
            max={120}
            value={durationText}
            placeholder="例如 5"
            onChange={(event) => {
              setDurationText(event.target.value)
              if (formError) setFormError('')
            }}
          />
        </label>

        <label className="field template-desc">
          <span className="field-label">简短说明</span>
          <input
            className="input"
            value={description}
            maxLength={200}
            placeholder="例如：走到窗边活动一下肩膀，看看远处"
            onChange={(event) => setDescription(event.target.value)}
          />
        </label>

        {formError ? (
          <div className="form-error template-form-wide" role="alert">
            {formError}
          </div>
        ) : null}

        <div className="template-form-actions template-form-wide">
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? '保存中…' : editingId !== null ? '保存修改' : '保存模板'}
          </button>
          {editingId !== null ? (
            <button type="button" className="btn btn-ghost" onClick={resetForm} disabled={saving}>
              取消编辑
            </button>
          ) : null}
        </div>
      </form>

      <div className="template-list-box">
        <h4 className="template-subtitle">已保存的模板</h4>
        {loading ? (
          <div className="skeleton-stack" aria-hidden="true">
            <div className="skeleton-row" />
            <div className="skeleton-row" />
          </div>
        ) : loadError ? (
          <div className="agent-error" role="alert">
            <span>{loadError}</span>
            <button type="button" className="btn-ghost agent-retry" onClick={() => void loadTemplates()}>
              重试
            </button>
          </div>
        ) : templates.length === 0 ? (
          <p className="state-desc template-empty">
            还没有活动模板。填写上面的名称和说明，保存一条常用活动即可复用。
          </p>
        ) : (
          <ul className="template-list">
            {templates.map((row) => (
              <li key={row.id} className="template-item">
                <div className="template-main">
                  <div className="template-head">
                    <h5 className="template-title">{row.title}</h5>
                    <span className="template-tag">{ACTIVITY_LABEL[row.activity_type]}</span>
                    {row.duration_minutes ? (
                      <span className="template-duration">建议 {row.duration_minutes} 分钟</span>
                    ) : null}
                  </div>
                  {row.description ? <p className="template-desc-text">{row.description}</p> : null}
                </div>
                <div className="template-actions">
                  <button
                    type="button"
                    className="btn btn-ghost template-btn"
                    onClick={() => startEdit(row)}
                    disabled={archivingId === row.id}
                  >
                    编辑
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost template-btn template-archive"
                    onClick={() => void handleArchive(row)}
                    disabled={archivingId === row.id}
                  >
                    {archivingId === row.id ? '归档中…' : '归档'}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <form className="template-add-box" onSubmit={handleAdd} noValidate>
        <h4 className="template-subtitle">用模板添加活动</h4>
        <div className="template-add-form">
          <label className="field">
            <span className="field-label">选择模板</span>
            <select
              className="select"
              value={selectedId}
              disabled={templates.length === 0}
              onChange={(event) => {
                setSelectedId(event.target.value)
                if (addError) setAddError('')
              }}
            >
              {templates.length === 0 ? <option value="">暂无可用模板</option> : null}
              {templates.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.title}
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span className="field-label">日期</span>
            <input
              className="input"
              type="date"
              value={addDate}
              onChange={(event) => {
                setAddDate(event.target.value)
                if (addError) setAddError('')
              }}
            />
          </label>

          <label className="field">
            <span className="field-label">时间</span>
            <input
              className="input"
              type="time"
              value={addTime}
              onChange={(event) => {
                setAddTime(event.target.value)
                if (addError) setAddError('')
              }}
            />
          </label>

          <button
            type="submit"
            className="btn btn-primary template-add-btn"
            disabled={templates.length === 0 || adding}
          >
            {adding ? '添加中…' : '添加到安排'}
          </button>
        </div>

        {addError ? (
          <div className="form-error template-add-error" role="alert">
            {addError}
          </div>
        ) : null}

        <p className="panel-hint template-add-hint">
          添加后成为当天的普通活动，可以在“今日安排”里完成、推迟或跳过；时间需落在可活动时段并避开免打扰。建议时长仅供参考，可按自己的情况调整。
        </p>
      </form>
    </div>
  )
}
