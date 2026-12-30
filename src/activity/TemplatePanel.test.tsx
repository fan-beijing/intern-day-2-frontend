import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { activityApi } from '../api/activity'
import type { ActivityTemplate } from '../api/activity'
import { ApiError } from '../api/client'
import TemplatePanel from './TemplatePanel'

vi.mock('../api/activity', () => ({
  activityApi: {
    listTemplates: vi.fn(),
    createTemplate: vi.fn(),
    updateTemplate: vi.fn(),
    archiveTemplate: vi.fn(),
    createFromTemplate: vi.fn(),
  },
}))

const DAY = '2026-12-29'

function sampleTemplate(overrides: Partial<ActivityTemplate> = {}): ActivityTemplate {
  return {
    id: 7,
    activity_type: 'stretch',
    title: '肩颈拉伸',
    description: '抬头看远处',
    duration_minutes: 5,
    archived_at: null,
    created_at: '2026-12-29T08:00:00',
    updated_at: '2026-12-29T08:00:00',
    ...overrides,
  }
}

function setup() {
  const onAdded = vi.fn()
  const onMessage = vi.fn()
  const view = render(<TemplatePanel date={DAY} onAdded={onAdded} onMessage={onMessage} />)
  return { onAdded, onMessage, view }
}

describe('TemplatePanel 活动模板', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(activityApi.listTemplates).mockResolvedValue([sampleTemplate()])
  })

  it('加载并展示自己的模板，编辑时回填表单并提交更新', async () => {
    vi.mocked(activityApi.updateTemplate).mockResolvedValue(sampleTemplate({ title: '起身走动' }))
    const { onMessage } = setup()

    expect(await screen.findByRole('heading', { name: '肩颈拉伸' })).toBeTruthy()
    expect(screen.getByText('建议 5 分钟')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '编辑' }))
    const titleInput = screen.getByLabelText('活动名称') as HTMLInputElement
    expect(titleInput.value).toBe('肩颈拉伸')
    expect((screen.getByLabelText('建议时长（分钟，可留空）') as HTMLInputElement).value).toBe('5')

    fireEvent.change(titleInput, { target: { value: '  起身走动  ' } })
    fireEvent.change(screen.getByLabelText('简短说明'), { target: { value: '去窗边站一会' } })
    fireEvent.click(screen.getByRole('button', { name: '保存修改' }))

    await waitFor(() => {
      expect(activityApi.updateTemplate).toHaveBeenCalledWith(7, {
        activity_type: 'stretch',
        title: '起身走动',
        description: '去窗边站一会',
        duration_minutes: 5,
      })
    })
    expect(activityApi.createTemplate).not.toHaveBeenCalled()
    expect(onMessage).toHaveBeenCalledWith('模板「起身走动」已更新')
  })

  it('新增模板：空名称和非法时长给出校验提示且不调用接口', async () => {
    const { onMessage } = setup()
    await screen.findByRole('heading', { name: '肩颈拉伸' })

    fireEvent.click(screen.getByRole('button', { name: '保存模板' }))
    expect(screen.getByText('请填写活动名称')).toBeTruthy()
    expect(activityApi.createTemplate).not.toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText('活动名称'), { target: { value: '接水' } })
    fireEvent.change(screen.getByLabelText('建议时长（分钟，可留空）'), { target: { value: '0' } })
    fireEvent.click(screen.getByRole('button', { name: '保存模板' }))
    expect(screen.getByText('建议时长应为 1–120 之间的整数，或留空')).toBeTruthy()
    expect(activityApi.createTemplate).not.toHaveBeenCalled()

    vi.mocked(activityApi.createTemplate).mockResolvedValue(sampleTemplate({ id: 9, title: '接水' }))
    fireEvent.change(screen.getByLabelText('建议时长（分钟，可留空）'), { target: { value: '3' } })
    fireEvent.change(screen.getByLabelText('简短说明'), { target: { value: '顺便活动一下' } })
    fireEvent.click(screen.getByRole('button', { name: '保存模板' }))

    await waitFor(() => {
      expect(activityApi.createTemplate).toHaveBeenCalledWith({
        activity_type: 'stretch',
        title: '接水',
        description: '顺便活动一下',
        duration_minutes: 3,
      })
    })
    expect(onMessage).toHaveBeenCalledWith('模板「接水」已保存')
  })

  it('归档模板后重新加载列表并刷新可选模板', async () => {
    vi.mocked(activityApi.archiveTemplate).mockResolvedValue(
      sampleTemplate({ archived_at: '2026-12-29T09:00:00' }),
    )
    vi.mocked(activityApi.listTemplates).mockResolvedValueOnce([sampleTemplate()]).mockResolvedValueOnce([])
    const { onMessage } = setup()

    await screen.findByRole('heading', { name: '肩颈拉伸' })
    fireEvent.click(screen.getByRole('button', { name: '归档' }))

    await waitFor(() => expect(activityApi.archiveTemplate).toHaveBeenCalledWith(7))
    expect(await screen.findByText(/还没有活动模板/)).toBeTruthy()
    expect(onMessage).toHaveBeenCalledWith('模板「肩颈拉伸」已归档，已创建的活动不受影响')
    expect((screen.getByRole('button', { name: '添加到安排' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('用模板添加活动：提交模板 id 与带 +08:00 的时间，并刷新当天安排', async () => {
    vi.mocked(activityApi.createFromTemplate).mockResolvedValue({
      id: 88,
      activity_type: 'stretch',
      title: '肩颈拉伸',
      description: '抬头看远处',
      scheduled_at: '2026-12-30T10:30:00+08:00',
      scheduled_date: '2026-12-30',
      status: 'planned',
      source: 'template',
      postponed_from: null,
      postpone_count: 0,
      skip_reason: null,
      can_complete: true,
      can_postpone: true,
      can_skip: true,
    })
    const { onAdded, onMessage } = setup()
    await screen.findByRole('heading', { name: '肩颈拉伸' })

    fireEvent.change(screen.getByLabelText('日期'), { target: { value: '2026-12-30' } })
    fireEvent.change(screen.getByLabelText('时间'), { target: { value: '10:30' } })
    fireEvent.click(screen.getByRole('button', { name: '添加到安排' }))

    await waitFor(() => {
      expect(activityApi.createFromTemplate).toHaveBeenCalledWith(7, '2026-12-30T10:30:00+08:00')
    })
    await waitFor(() => expect(onAdded).toHaveBeenCalled())
    expect(onMessage).toHaveBeenCalledWith('已按模板添加「肩颈拉伸」到 2026-12-30 10:30')
  })

  it('从模板添加失败时显示后端原因且不刷新安排', async () => {
    vi.mocked(activityApi.createFromTemplate).mockRejectedValue(
      new ApiError(409, '第 1 条：12:30 落在免打扰时段内'),
    )
    const { onAdded } = setup()
    await screen.findByRole('heading', { name: '肩颈拉伸' })

    fireEvent.change(screen.getByLabelText('时间'), { target: { value: '12:30' } })
    fireEvent.click(screen.getByRole('button', { name: '添加到安排' }))

    expect(await screen.findByText('第 1 条：12:30 落在免打扰时段内')).toBeTruthy()
    expect(onAdded).not.toHaveBeenCalled()
  })
})
