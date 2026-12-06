import { getHongKongDateParts } from './time'

export interface PublicHoliday {
  date: string // YYYY-MM-DD
  name: string
}

export interface NextHolidayInfo {
  date: string
  month: number
  day: number
  name: string
  daysUntil: number
}

export interface HongKongHolidayInfo {
  todayHoliday: PublicHoliday | null
  nextHolidays: NextHolidayInfo[]
}

export interface LunarSolarTermInfo {
  lunarDateText: string
  todayTerm: string | null
  currentTerm: string
  nextTerm: {
    name: string
    month: number
    day: number
    daysUntil: number
  }
}

// Official Hong Kong Public Holidays (2026–2027), sourced from 1823.gov.hk
const HK_PUBLIC_HOLIDAYS: PublicHoliday[] = [
  // 2026
  { date: '2026-01-01', name: '一月一日' },
  { date: '2026-02-17', name: '農曆年初一' },
  { date: '2026-02-18', name: '農曆年初二' },
  { date: '2026-02-19', name: '農曆年初三' },
  { date: '2026-04-03', name: '耶穌受難節' },
  { date: '2026-04-04', name: '耶穌受難節翌日' },
  { date: '2026-04-06', name: '清明節翌日' },
  { date: '2026-04-07', name: '復活節星期一翌日' },
  { date: '2026-05-01', name: '勞動節' },
  { date: '2026-05-25', name: '佛誕翌日' },
  { date: '2026-06-19', name: '端午節' },
  { date: '2026-07-01', name: '香港特區成立紀念日' },
  { date: '2026-09-26', name: '中秋節翌日' },
  { date: '2026-10-01', name: '國慶日' },
  { date: '2026-10-19', name: '重陽節翌日' },
  { date: '2026-12-25', name: '聖誕節' },
  { date: '2026-12-26', name: '聖誕節後第一個周日' },
  // 2027
  { date: '2027-01-01', name: '一月一日' },
  { date: '2027-02-06', name: '農曆年初一' },
  { date: '2027-02-08', name: '農曆年初三' },
  { date: '2027-02-09', name: '農曆年初四' },
  { date: '2027-03-26', name: '耶穌受難節' },
  { date: '2027-03-27', name: '耶穌受難節翌日' },
  { date: '2027-03-29', name: '復活節星期一' },
  { date: '2027-04-05', name: '清明節' },
  { date: '2027-05-01', name: '勞動節' },
  { date: '2027-05-13', name: '佛誕' },
  { date: '2027-06-09', name: '端午節' },
  { date: '2027-07-01', name: '香港特區成立紀念日' },
  { date: '2027-09-16', name: '中秋節翌日' },
  { date: '2027-10-01', name: '國慶日' },
  { date: '2027-10-08', name: '重陽節' },
  { date: '2027-12-25', name: '聖誕節' },
  { date: '2027-12-27', name: '聖誕節後第一個周日' },
]

function toUtcDayNumber(year: number, month: number, day: number): number {
  return Math.floor(Date.UTC(year, month - 1, day) / 86_400_000)
}

function parseYmd(ymd: string): { year: number; month: number; day: number } {
  const [y, m, d] = ymd.split('-').map(Number)
  return { year: y, month: m, day: d }
}

export function getHongKongHolidayInfo(
  date: Date = new Date(),
  count = 3,
): HongKongHolidayInfo {
  const { year, month, day } = getHongKongDateParts(date)
  const todayStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
  const todayNum = toUtcDayNumber(year, month, day)

  let todayHoliday: PublicHoliday | null = null
  const nextHolidays: NextHolidayInfo[] = []

  for (const h of HK_PUBLIC_HOLIDAYS) {
    if (h.date === todayStr) {
      todayHoliday = h
      continue
    }
    const parsed = parseYmd(h.date)
    const hNum = toUtcDayNumber(parsed.year, parsed.month, parsed.day)
    if (hNum > todayNum) {
      nextHolidays.push({
        date: h.date,
        month: parsed.month,
        day: parsed.day,
        name: h.name,
        daysUntil: hNum - todayNum,
      })
      if (nextHolidays.length >= count) {
        break
      }
    }
  }

  return { todayHoliday, nextHolidays }
}

export function isHongKongPublicHoliday(date: Date = new Date()): boolean {
  return getHongKongHolidayInfo(date).todayHoliday !== null
}

// 24 Solar Terms in chronological order within a Gregorian year (UTC+8 Hong Kong time)
const SOLAR_TERMS = [
  '小寒', '大寒', '立春', '雨水', '驚蟄', '春分',
  '清明', '穀雨', '立夏', '小滿', '芒種', '夏至',
  '小暑', '大暑', '立秋', '處暑', '白露', '秋分',
  '寒露', '霜降', '立冬', '小雪', '大雪', '冬至',
] as const

// Standard astronomical minute offsets from 1900-01-06 02:05 UTC for each solar term
const SOLAR_TERM_INFO = [
  0, 21208, 42467, 63836, 85337, 107014,
  128867, 150921, 173149, 195551, 218072, 240693,
  263343, 285989, 308563, 331033, 353350, 375494,
  397447, 419210, 440795, 462224, 483532, 504758,
]

function getSolarTermDateInYear(
  year: number,
  termIndex: number,
): { year: number; month: number; day: number; name: string } {
  const baseUtcMs = Date.UTC(1900, 0, 6, 2, 5, 0)
  const termUtcMs =
    baseUtcMs +
    31556925974.7 * (year - 1900) +
    SOLAR_TERM_INFO[termIndex] * 60_000
  // Convert to UTC+8 (Hong Kong time)
  const hkDate = new Date(termUtcMs + 8 * 3_600_000)
  return {
    year: hkDate.getUTCFullYear(),
    month: hkDate.getUTCMonth() + 1,
    day: hkDate.getUTCDate(),
    name: SOLAR_TERMS[termIndex],
  }
}

const LUNAR_MONTHS_TC = [
  '',
  '正月',
  '二月',
  '三月',
  '四月',
  '五月',
  '六月',
  '七月',
  '八月',
  '九月',
  '十月',
  '十一月',
  '十二月',
]

const LUNAR_DAYS_TC = [
  '', '初一', '初二', '初三', '初四', '初五', '初六', '初七', '初八', '初九', '初十',
  '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十',
  '廿一', '廿二', '廿三', '廿四', '廿五', '廿六', '廿七', '廿八', '廿九', '三十',
]

const EN_MONTH_TO_NUM: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
  first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6,
  seventh: 7, eighth: 8, ninth: 9, tenth: 10, eleventh: 11, twelfth: 12,
}

function parseLunarMonthToTc(rawMonth: string): string {
  const trimmed = rawMonth.trim()
  if (!trimmed) return ''

  const isLeap = /閏|闰|bis|leap/i.test(trimmed)

  // Match explicit digits (e.g. "10", "10月", "Mo10", "6bis")
  const digitMatch = trimmed.match(/(\d{1,2})/)
  if (digitMatch) {
    const num = Number(digitMatch[1])
    if (num >= 1 && num <= 12) {
      return `${isLeap ? '閏' : ''}${LUNAR_MONTHS_TC[num]}`
    }
  }

  // Match Chinese month words (e.g. "正月", "冬月", "臘月", "十月", "閏六月")
  const cleanedZh = trimmed.replace(/[閏闰月]/g, '')
  const zhMap: Record<string, number> = {
    正: 1, 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6,
    七: 7, 八: 8, 九: 9, 十: 10, 十一: 11, 冬: 11, 十二: 12, 臘: 12, 腊: 12,
  }
  if (zhMap[cleanedZh]) {
    return `${isLeap ? '閏' : ''}${LUNAR_MONTHS_TC[zhMap[cleanedZh]]}`
  }

  // Fallback for English month strings on non-Chinese OS locales
  const lower = trimmed.toLowerCase()
  for (const [k, num] of Object.entries(EN_MONTH_TO_NUM)) {
    if (lower.includes(k)) {
      return `${isLeap ? '閏' : ''}${LUNAR_MONTHS_TC[num]}`
    }
  }

  return ''
}

function formatLunarDateTc(date: Date): string {
  try {
    const parts = new Intl.DateTimeFormat('zh-Hant-HK-u-ca-chinese', {
      timeZone: 'Asia/Hong_Kong',
      month: 'numeric',
      day: 'numeric',
    }).formatToParts(date)

    let rawMonth = ''
    let rawDay = ''
    for (const p of parts) {
      if (p.type === 'month') rawMonth = p.value
      if (p.type === 'day') rawDay = p.value
    }

    const monthText = parseLunarMonthToTc(rawMonth)
    const dayMatch = rawDay.match(/(\d{1,2})/)
    const dayNum = dayMatch ? Number(dayMatch[1]) : 0
    const dayText = dayNum >= 1 && dayNum <= 30 ? LUNAR_DAYS_TC[dayNum] : ''

    if (monthText && dayText) {
      return `農曆${monthText}${dayText}`
    }
  } catch {
    // ignore
  }
  return ''
}

export function getLunarAndSolarTermInfo(date: Date = new Date()): LunarSolarTermInfo {
  const { year, month, day } = getHongKongDateParts(date)
  const todayNum = toUtcDayNumber(year, month, day)

  const candidates: Array<{
    name: string
    month: number
    day: number
    dayNum: number
  }> = []

  for (const y of [year - 1, year, year + 1]) {
    for (let i = 0; i < 24; i++) {
      const t = getSolarTermDateInYear(y, i)
      candidates.push({
        name: t.name,
        month: t.month,
        day: t.day,
        dayNum: toUtcDayNumber(t.year, t.month, t.day),
      })
    }
  }

  let todayTerm: string | null = null
  let currentTerm = '小寒'
  let nextTerm = { name: '小寒', month: 1, day: 5, daysUntil: 1 }

  for (const c of candidates) {
    if (c.dayNum === todayNum) {
      todayTerm = c.name
      currentTerm = c.name
    } else if (c.dayNum < todayNum) {
      currentTerm = c.name
    } else if (c.dayNum > todayNum) {
      nextTerm = {
        name: c.name,
        month: c.month,
        day: c.day,
        daysUntil: c.dayNum - todayNum,
      }
      break
    }
  }

  return {
    lunarDateText: formatLunarDateTc(date),
    todayTerm,
    currentTerm,
    nextTerm,
  }
}
