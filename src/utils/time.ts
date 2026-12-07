import type { TabId, TimeRange } from '../types/dashboard'
import { isHongKongPublicHoliday } from './calendar'

const HK_TIMEZONE = 'Asia/Hong_Kong'
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/

export const DEFAULT_WORK_TIME_RANGE: TimeRange = { start: '07:00', end: '10:00' }
export const DEFAULT_HOME_TIME_RANGE: TimeRange = { start: '17:00', end: '21:00' }
export const DEFAULT_WORK_DAYS: number[] = [1, 2, 3, 4, 5]

export interface CommuteScheduleConfig {
  workTimeRange: TimeRange
  homeTimeRange: TimeRange
  workDays?: number[]
  holidayAutoCommon?: boolean
  isOnLeave?: boolean
}

const WEEKDAYS_TC = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']

export function isValidTimeString(value: unknown): value is string {
  return typeof value === 'string' && TIME_RE.test(value)
}

export function timeStringToMinutes(value: string): number {
  const [h, m] = value.split(':').map(Number)
  return h * 60 + m
}

/**
 * Splits a half-open [start, end) time range on the 24-hour clock into 1 or 2 intervals within [0, 1440).
 * Supports overnight ranges (e.g. 22:00 - 02:00 -> [1320, 1440) and [0, 120)).
 */
function toClockIntervals(range: TimeRange): Array<[number, number]> {
  const start = timeStringToMinutes(range.start)
  const end = timeStringToMinutes(range.end)
  if (start === end) return []
  if (start < end) return [[start, end]]
  return [
    [start, 1440],
    [0, end],
  ]
}

export function isTimeInRange(minutes: number, range: TimeRange): boolean {
  const intervals = toClockIntervals(range)
  return intervals.some(([s, e]) => minutes >= s && minutes < e)
}

export function doTimeRangesOverlap(a: TimeRange, b: TimeRange): boolean {
  const intervalsA = toClockIntervals(a)
  const intervalsB = toClockIntervals(b)
  for (const [a1, a2] of intervalsA) {
    for (const [b1, b2] of intervalsB) {
      if (a1 < b2 && b1 < a2) return true
    }
  }
  return false
}

export function validateCommuteTimeRanges(
  work: TimeRange,
  home: TimeRange,
): string | null {
  if (
    !isValidTimeString(work.start) ||
    !isValidTimeString(work.end) ||
    !isValidTimeString(home.start) ||
    !isValidTimeString(home.end)
  ) {
    return '請輸入有效的 24 小時制時間（HH:MM）。'
  }
  if (work.start === work.end) {
    return '返工時段的開始與結束時間不能相同。'
  }
  if (home.start === home.end) {
    return '收工時段的開始與結束時間不能相同。'
  }
  if (doTimeRangesOverlap(work, home)) {
    return '返工時段與收工時段不能重疊，請調整時間。'
  }
  return null
}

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
 * Smart default tab based on user-defined commute schedule (HK time):
 * - If isOnLeave is enabled -> 'holiday' (常用)
 * - If today's weekday is not in workDays, or holidayAutoCommon is enabled on a HK public holiday -> 'holiday' (常用)
 * - If current HK time is within workTimeRange -> 'commute_to_work' (返工)
 * - If current HK time is within homeTimeRange -> 'commute_home' (收工)
 * - Otherwise -> 'holiday' (常用)
 */
export function getDefaultTabByTime(
  schedule?: CommuteScheduleConfig,
  date: Date = new Date(),
): TabId {
  if (schedule?.isOnLeave) {
    return 'holiday'
  }
  const { dayOfWeek, hour, minute } = getHongKongDateParts(date)
  const workDays = schedule?.workDays ?? DEFAULT_WORK_DAYS
  const holidayAutoCommon = schedule?.holidayAutoCommon ?? true
  if (
    !workDays.includes(dayOfWeek) ||
    (holidayAutoCommon && isHongKongPublicHoliday(date))
  ) {
    return 'holiday'
  }
  const workRange = schedule?.workTimeRange ?? DEFAULT_WORK_TIME_RANGE
  const homeRange = schedule?.homeTimeRange ?? DEFAULT_HOME_TIME_RANGE
  const nowMinutes = hour * 60 + minute
  if (isTimeInRange(nowMinutes, workRange)) {
    return 'commute_to_work'
  }
  if (isTimeInRange(nowMinutes, homeRange)) {
    return 'commute_home'
  }
  return 'holiday'
}

export type AppModeKey = 'leave' | 'work' | 'home' | 'daily'

export function getAppModeInfo(
  scheduledTab: TabId,
  isOnLeave: boolean,
): { key: AppModeKey; label: string } {
  if (isOnLeave) {
    return { key: 'leave', label: '放假模式' }
  }
  if (scheduledTab === 'commute_to_work') {
    return { key: 'work', label: '返工模式' }
  }
  if (scheduledTab === 'commute_home') {
    return { key: 'home', label: '收工模式' }
  }
  return { key: 'daily', label: '日常模式' }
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
