import type { WeekData } from '../api/activity'

const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日']

function dayLabel(iso: string): string {
  const [, month, day] = iso.split('-')
  return `${Number(month)}/${Number(day)}`
}

/** 用周一的日期推出这一列是周几，避免再解析一次时间戳。 */
function weekdayOf(iso: string): string {
  const date = new Date(`${iso}T00:00:00`)
  return WEEKDAYS[(date.getDay() + 6) % 7]
}

interface Props {
  week: WeekData | null
  loading: boolean
}

export default function WeekPanel({ week, loading }: Props) {
  if (loading && !week) {
    return <div className="skeleton-row" aria-hidden="true" />
  }
  if (!week) {
    return <p className="panel-hint">周统计暂时没有数据。</p>
  }

  const cards = [
    { label: '本周计划', value: week.total, tone: 'ink' },
    { label: '已完成', value: week.completed, tone: 'done' },
    { label: '推迟次数', value: week.postponed, tone: 'shift' },
    { label: '已跳过', value: week.skipped, tone: 'skip' },
  ]

  const peak = Math.max(1, ...week.days.map((day) => day.total))

  return (
    <div className="week-panel">
      <div className="week-cards">
        {cards.map((card) => (
          <div key={card.label} className={`week-card tone-${card.tone}`}>
            <span className="week-card-value">{card.value}</span>
            <span className="week-card-label">{card.label}</span>
          </div>
        ))}
      </div>

      <p className="panel-hint">
        {week.week_start} 至 {week.week_end}，还有 {week.pending} 条待处理。
      </p>

      <ul className="week-bars">
        {week.days.map((day) => {
          const ratio = day.total === 0 ? 0 : day.completed / day.total
          return (
            <li key={day.date} className="week-bar">
              <span className="week-bar-day">
                {weekdayOf(day.date)}
                <em>{dayLabel(day.date)}</em>
              </span>
              <span className="week-bar-track">
                <span
                  className="week-bar-fill"
                  style={{ width: `${(day.total / peak) * 100}%` }}
                >
                  <span
                    className="week-bar-done"
                    style={{ width: `${ratio * 100}%` }}
                    aria-hidden="true"
                  />
                </span>
              </span>
              <span className="week-bar-num">
                {day.completed}/{day.total}
                {day.skipped > 0 ? <em className="week-bar-skip">跳 {day.skipped}</em> : null}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
