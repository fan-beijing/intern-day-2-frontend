import type { ActivityType } from '../api/activity'

export const ACTIVITY_LABEL: Record<ActivityType, string> = {
  walk: '站起来走动',
  water: '接水或去洗手间',
  stretch: '肩颈放松',
  stand: '短暂站立伸展',
}

export const ACTIVITY_TYPES: ActivityType[] = ['walk', 'water', 'stretch', 'stand']

/**
 * 计划时间直接截取 ISO 字符串里的 HH:MM。
 *
 * 后端返回的是「墙上时间 + 固定偏移」的形式（如 2026-12-01T10:30:00+08:00），
 * 交给 new Date() 再按浏览器时区格式化，跨时区打开会显示成别的时间。
 * 活动安排本来就是按用户本地墙上时间排的，取字符串最贴近原意。
 */
export function timeOf(iso: string): string {
  return iso.slice(11, 16)
}
