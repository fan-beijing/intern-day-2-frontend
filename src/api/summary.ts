/**
 * 每日活动总结的接口封装。
 *
 * 日报由后台 Worker 生成，页面只读保存好的结果；手动触发用于补跑，
 * 入队后立即返回，不在这里等模型。沿用 client.ts 的令牌和错误提取。
 */

import { request } from './client'

export type ReportStatus = 'generating' | 'success' | 'failed'

export interface DailyStats {
  report_date: string
  planned: number
  completed: number
  skipped: number
  pending: number
  postpone_operations: number
  has_records: boolean
  sedentary_note: string
}

export interface DailyReport {
  id: number
  user_id: number
  report_date: string
  status: ReportStatus
  stats: DailyStats
  review: string
  advice: string
  sedentary_note: string
  error_message: string | null
  generated_at: string | null
}

export type DailyState = 'ready' | 'missing' | 'stale'

export interface DailyQuery {
  date: string
  report: DailyReport | null
  state: DailyState
  hint: string
}

export type TriggerState = 'queued' | 'already_queued' | 'already_reported'

export interface TriggerResult {
  date: string
  job_id: string
  state: TriggerState
  hint: string
}

export const summaryApi = {
  getDaily(date?: string): Promise<DailyQuery> {
    const query = date ? `?date=${encodeURIComponent(date)}` : ''
    return request<DailyQuery>(`/summary/daily${query}`)
  },
  trigger(date?: string): Promise<TriggerResult> {
    return request<TriggerResult>('/summary/daily/trigger', {
      method: 'POST',
      body: JSON.stringify(date ? { date } : {}),
    })
  },
}
