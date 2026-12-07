import { useEffect, useState } from 'react'
import { CalendarDays, ChevronDown, Moon, Settings, Sun } from 'lucide-react'
import type { TabId } from '../types/dashboard'
import { getHongKongHolidayInfo, getLunarAndSolarTermInfo } from '../utils/calendar'
import {
  formatHongKongDate,
  formatTimeWithSeconds,
  getAppModeInfo,
} from '../utils/time'

interface TopAppBarProps {
  isDark: boolean
  onToggleTheme: () => void
  onOpenSettings: () => void
  scheduledTab: TabId
  isOnLeave: boolean
}

export function TopAppBar({
  isDark,
  onToggleTheme,
  onOpenSettings,
  scheduledTab,
  isOnLeave,
}: TopAppBarProps) {
  const [now, setNow] = useState(() => new Date())
  const [holidayExpanded, setHolidayExpanded] = useState(false)

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date())
    }, 1000)
    return () => window.clearInterval(timer)
  }, [])

  const { dateText, weekdayText } = formatHongKongDate(now)
  const liveClockText = formatTimeWithSeconds(now)
  const [clockHm, clockSec] = [liveClockText.slice(0, 5), liveClockText.slice(5)]
  const lunarInfo = getLunarAndSolarTermInfo(now)
  const holidayInfo = getHongKongHolidayInfo(now, 3)
  const firstHoliday = holidayInfo.nextHolidays[0] ?? null
  const solarTermBadge = lunarInfo.todayTerm
    ? `今日節氣：${lunarInfo.todayTerm}`
    : lunarInfo.nextTerm.daysUntil === 1
      ? `今日節氣：${lunarInfo.currentTerm}（明日${lunarInfo.nextTerm.name}）`
      : `今日節氣：${lunarInfo.currentTerm}`

  const modeInfo = getAppModeInfo(scheduledTab, isOnLeave)

  const modeBadgeClasses =
    modeInfo.key === 'leave'
      ? 'bg-amber-100/90 text-amber-800 ring-1 ring-amber-200/80 dark:bg-amber-500/20 dark:text-amber-300 dark:ring-amber-400/25'
      : modeInfo.key === 'work'
        ? 'bg-sky-100/90 text-sky-800 ring-1 ring-sky-200/80 dark:bg-sky-500/20 dark:text-sky-300 dark:ring-sky-400/25'
        : modeInfo.key === 'home'
          ? 'bg-indigo-100/90 text-indigo-800 ring-1 ring-indigo-200/80 dark:bg-indigo-500/20 dark:text-indigo-300 dark:ring-indigo-400/25'
          : 'bg-emerald-100/80 text-emerald-800 ring-1 ring-emerald-200/80 dark:bg-emerald-500/20 dark:text-emerald-300 dark:ring-emerald-400/25'

  const modeDotClasses =
    modeInfo.key === 'leave'
      ? 'bg-amber-500 dark:bg-amber-400'
      : modeInfo.key === 'work'
        ? 'bg-sky-500 dark:bg-sky-400'
        : modeInfo.key === 'home'
          ? 'bg-indigo-500 dark:bg-indigo-400'
          : 'bg-emerald-500 dark:bg-emerald-400'

  return (
    <header className="space-y-2 pt-3 pb-2">
      {/* Row 1: App Title (出行小幫手) + Current Mode Badge + Theme & Settings Buttons */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <img
            src="./icon.svg"
            alt=""
            aria-hidden="true"
            className="h-6 w-6 shrink-0"
          />
          <h1 className="truncate text-[19px] font-extrabold tracking-tight text-slate-900 dark:text-white">
            出行小幫手
          </h1>
          <button
            id="current-mode-badge"
            type="button"
            onClick={onOpenSettings}
            title="點擊切換或設定模式"
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold transition active:scale-95 ${modeBadgeClasses}`}
          >
            <span
              aria-hidden="true"
              className={`h-1.5 w-1.5 rounded-full ${modeDotClasses}`}
            />
            {modeInfo.label}
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            id="theme-toggle-btn"
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? '切換至淺色模式' : '切換至深色模式'}
            title={isDark ? '切換至淺色模式' : '切換至深色模式'}
            className="surface-card flex h-9 w-9 items-center justify-center rounded-xl text-slate-700 transition hover:bg-slate-100 active:scale-95 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <button
            id="settings-btn"
            type="button"
            onClick={onOpenSettings}
            aria-label="開啟設定"
            title="開啟設定"
            className="surface-card flex h-9 w-9 items-center justify-center rounded-xl text-slate-700 transition hover:bg-slate-100 active:scale-95 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Row 2: Persistent Date, Live 24h Clock, Lunar Date & Solar Term */}
      <div className="surface-card flex items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-baseline gap-1.5">
            <span className="text-sm font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {dateText}
            </span>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {weekdayText}
            </span>
          </div>
          <div className="font-kai flex flex-wrap items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
            {lunarInfo.lunarDateText && <span>{lunarInfo.lunarDateText}</span>}
            <span
              className={`rounded-md px-1.5 py-0.5 text-xs font-semibold ${
                lunarInfo.todayTerm
                  ? 'bg-amber-100/90 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                  : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              {solarTermBadge}
            </span>
          </div>
        </div>

        <div
          id="live-clock"
          aria-label={`香港時間 ${liveClockText}`}
          className="font-tabular flex shrink-0 items-baseline leading-none tracking-tight"
        >
          <span className="text-[26px] font-extrabold text-slate-900 dark:text-white">
            {clockHm}
          </span>
          <span className="ml-0.5 text-sm font-semibold text-slate-400 dark:text-slate-400">
            {clockSec}
          </span>
        </div>
      </div>

      {/* Row 3: Collapsible HK Public Holiday Strip (next 3 upcoming) */}
      {(holidayInfo.todayHoliday || holidayInfo.nextHolidays.length > 0) && (
        <div className="surface-card overflow-hidden rounded-xl">
          <button
            id="toggle-holiday-btn"
            type="button"
            aria-expanded={holidayExpanded}
            onClick={() => setHolidayExpanded((v) => !v)}
            className="flex w-full items-center justify-between gap-2 px-3.5 py-2 text-left text-xs transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
          >
            <div className="flex min-w-0 items-center gap-2">
              <span className="inline-flex shrink-0 items-center gap-1 font-bold text-slate-700 dark:text-slate-200">
                <CalendarDays className="h-3.5 w-3.5 text-rose-500 dark:text-rose-400" />
                公眾假期
              </span>
              {holidayInfo.todayHoliday ? (
                <span className="truncate font-semibold text-rose-600 dark:text-rose-400">
                  今日：{holidayInfo.todayHoliday.name}
                </span>
              ) : (
                firstHoliday && (
                  <span className="truncate text-slate-500 dark:text-slate-400">
                    {firstHoliday.name}（{firstHoliday.month}月{firstHoliday.day}日）
                  </span>
                )
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {firstHoliday && (
                <span className="font-tabular rounded-md bg-rose-50 px-1.5 py-0.5 text-xs font-bold text-rose-600 dark:bg-rose-500/15 dark:text-rose-300">
                  {firstHoliday.daysUntil === 1
                    ? '明日放假'
                    : `還有 ${firstHoliday.daysUntil} 日`}
                </span>
              )}
              <ChevronDown
                className={`h-3.5 w-3.5 text-slate-400 transition-transform ${
                  holidayExpanded ? 'rotate-180' : ''
                }`}
              />
            </div>
          </button>

          {holidayExpanded && (
            <div
              id="holiday-countdown-strip"
              className="space-y-1.5 border-t border-slate-100 px-3.5 pt-2 pb-2.5 text-xs dark:border-slate-800/90"
            >
              {holidayInfo.todayHoliday && (
                <div className="font-semibold text-rose-600 dark:text-rose-400">
                  今日公眾假期：{holidayInfo.todayHoliday.name}
                </div>
              )}

              {holidayInfo.nextHolidays.map((h, idx) => (
                <div
                  key={h.date}
                  className="flex items-center justify-between gap-2 text-slate-600 dark:text-slate-300"
                >
                  <span className="truncate">
                    <strong className="font-semibold text-slate-800 dark:text-slate-100">
                      {h.name}
                    </strong>
                    <span className="font-tabular ml-1 text-slate-400 dark:text-slate-500">
                      ({h.month}月{h.day}日)
                    </span>
                  </span>

                  <span
                    className={`font-tabular shrink-0 rounded-lg px-2 py-0.5 text-xs font-bold ${
                      idx === 0
                        ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300'
                        : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {h.daysUntil === 1 ? '明日放假' : `還有 ${h.daysUntil} 日`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </header>
  )
}
