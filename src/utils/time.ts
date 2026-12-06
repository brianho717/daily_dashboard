import type { TabId } from '../types/dashboard'
import { isHongKongPublicHoliday } from './calendar'

const HK_TIMEZONE = 'Asia/Hong_Kong'

const WEEKDAYS_TC = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']

export function getHongKongDateParts(date: Date = new Date()) {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: HK_TIMEZONE,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
    weekday: 'short',
    hour12: false,
  })
  const parts = formatter.formatToParts(date)
  const map: Record<string, string> = {}
  for (const part of parts) {
    map[part.type] = part.value
  }
  const weekdayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  }
  const hour = Number(map.hour) === 24 ? 0 : Number(map.hour)
  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    hour,
    minute: Number(map.minute),
    second: Number(map.second),
    dayOfWeek: weekdayMap[map.weekday] ?? date.getDay(),
  }
}

/**
 * Smart default tab:
 * - Saturday, Sunday, or Hong Kong public holiday -> 'holiday' (常用)
 * - Weekday before 13:00 HK time -> 'commute_to_work'
 * - Weekday 13:00 or later -> 'commute_home'
 */
export function getDefaultTabByTime(date: Date = new Date()): TabId {
  const { dayOfWeek, hour } = getHongKongDateParts(date)
  if (dayOfWeek === 0 || dayOfWeek === 6 || isHongKongPublicHoliday(date)) {
    return 'holiday'
  }
  return hour < 13 ? 'commute_to_work' : 'commute_home'
}

export function formatHongKongDate(date: Date = new Date()): {
  dateText: string
  weekdayText: string
} {
  const { year, month, day, dayOfWeek } = getHongKongDateParts(date)
  return {
    dateText: `${year}年${month}月${day}日`,
    weekdayText: WEEKDAYS_TC[dayOfWeek],
  }
}

export function formatClockTime(isoString: string | null): string | null {
  if (!isoString) return null
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return null
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: HK_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date)
}

export function formatTimeWithSeconds(date: Date): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: HK_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date)
}

export function getMinutesUntil(isoString: string | null, now: Date = new Date()): number | null {
  if (!isoString) return null
  const target = new Date(isoString)
  if (Number.isNaN(target.getTime())) return null
  const diffMs = target.getTime() - now.getTime()
  return Math.max(0, Math.round(diffMs / 60000))
}
