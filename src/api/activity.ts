/**
 * 久坐活动助手的接口封装。
 *
 * 复用 client.ts 里的 request：同一个 BASE_URL、同一个令牌注入、同一套错误信息提取，
 * 不为了新页面另外引入网络库。业务错误（409）会把后端给的 detail 原样带到界面上，
 * 例如「12:30 落在免打扰时段内」，用户能直接照着改。
 */

import { request } from './client'

export type ActivityType = 'walk' | 'water' | 'stretch' | 'stand'
export type ActivityStatus = 'planned' | 'completed' | 'postponed' | 'skipped'
export type PlanSource = 'rule' | 'agent' | 'manual' | 'template'
export type PostponePolicy = 'next_slot' | 'next_day'

export interface WindowInfo {
  label: string
  start: string
  end: string
  length_minutes: number
}

export interface ActivitySettings {
  work_start: string
  work_end: string
  morning_start: string
  morning_end: string
  afternoon_start: string
  afternoon_end: string
  quiet_enabled: boolean
  quiet_start: string
  quiet_end: string
  daily_target: number
  reminders_enabled: boolean
  remind_during_work: boolean
  postpone_policy: PostponePolicy
  updated_at: string | null
  windows: WindowInfo[]
}

export type SettingsInput = Omit<ActivitySettings, 'updated_at' | 'windows'>

export interface ActivityPlan {
  id: number
  activity_type: ActivityType
  title: string
  description: string
  scheduled_at: string
  scheduled_date: string
  status: ActivityStatus
  source: PlanSource
  postponed_from: string | null
  postpone_count: number
  skip_reason: string | null
  can_complete: boolean
  can_postpone: boolean
  can_skip: boolean
}

export interface DayStats {
  total: number
  planned: number
  completed: number
  postponed: number
  skipped: number
}

export interface DayData {
  date: string
  settings: ActivitySettings
  plans: ActivityPlan[]
  stats: DayStats
  reminder_due: boolean
  reminder_text: string
}

export interface SuggestionItem {
  activity_type: ActivityType
  title: string
  description: string
  scheduled_at: string
  window_label: string
}

export interface Suggestion {
  date: string
  target: number
  items: SuggestionItem[]
  notes: string[]
}

export interface WeekDayStat {
  date: string
  total: number
  completed: number
  postponed: number
  skipped: number
}

export interface WeekData {
  week_start: string
  week_end: string
  total: number
  completed: number
  postponed: number
  skipped: number
  pending: number
  days: WeekDayStat[]
}

export interface PostponeResult {
  plan: ActivityPlan
  note: string | null
}

export interface ManualPlanInput {
  activity_type: ActivityType
  title: string
  description: string
  scheduled_at: string
}

export interface ActivityTemplate {
  id: number
  activity_type: ActivityType
  title: string
  description: string
  duration_minutes: number | null
  archived_at: string | null
  created_at: string | null
  updated_at: string | null
}

export interface TemplateInput {
  activity_type: ActivityType
  title: string
  description: string
  duration_minutes: number | null
}

const json = (body: unknown): RequestInit => ({
  method: 'POST',
  body: JSON.stringify(body),
})

export const activityApi = {
  getSettings(): Promise<ActivitySettings> {
    return request<ActivitySettings>('/activity/settings')
  },
  saveSettings(input: SettingsInput): Promise<ActivitySettings> {
    return request<ActivitySettings>('/activity/settings', {
      method: 'PUT',
      body: JSON.stringify(input),
    })
  },
  getDay(date: string): Promise<DayData> {
    return request<DayData>(`/activity/day?date=${encodeURIComponent(date)}`)
  },
  generate(date: string, target?: number): Promise<{ created: number; notes: string[] }> {
    return request(`/activity/day/generate`, json({ date, target }))
  },
  getSuggestion(date: string, target?: number): Promise<Suggestion> {
    const query = new URLSearchParams({ date })
    if (target) query.set('target', String(target))
    return request<Suggestion>(`/activity/suggestion?${query.toString()}`)
  },
  savePlans(
    date: string,
    source: PlanSource,
    items: ManualPlanInput[],
  ): Promise<{ created: number; plans: ActivityPlan[] }> {
    return request(`/activity/plans`, json({ date, source, items }))
  },
  complete(id: number): Promise<ActivityPlan> {
    return request<ActivityPlan>(`/activity/plans/${id}/complete`, { method: 'POST' })
  },
  postpone(id: number): Promise<PostponeResult> {
    return request<PostponeResult>(`/activity/plans/${id}/postpone`, { method: 'POST' })
  },
  skip(id: number, reason?: string): Promise<ActivityPlan> {
    return request<ActivityPlan>(`/activity/plans/${id}/skip`, json({ reason }))
  },
  getWeek(date: string): Promise<WeekData> {
    return request<WeekData>(`/activity/week?date=${encodeURIComponent(date)}`)
  },
  listTemplates(): Promise<ActivityTemplate[]> {
    return request<ActivityTemplate[]>('/activity/templates')
  },
  createTemplate(input: TemplateInput): Promise<ActivityTemplate> {
    return request<ActivityTemplate>('/activity/templates', json(input))
  },
  updateTemplate(id: number, input: TemplateInput): Promise<ActivityTemplate> {
    return request<ActivityTemplate>(`/activity/templates/${id}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    })
  },
  archiveTemplate(id: number): Promise<ActivityTemplate> {
    return request<ActivityTemplate>(`/activity/templates/${id}/archive`, { method: 'POST' })
  },
  createFromTemplate(templateId: number, scheduledAt: string): Promise<ActivityPlan> {
    return request<ActivityPlan>(
      '/activity/plans/from-template',
      json({ template_id: templateId, scheduled_at: scheduledAt }),
    )
  },
}
