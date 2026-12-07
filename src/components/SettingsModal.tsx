import { useCallback, useEffect, useState } from 'react'
import {
  AlertCircle,
  CalendarClock,
  Clock,
  Coffee,
  Footprints,
  MapPin,
  RotateCcw,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import type { TabId, TimeRange, UserSettings } from '../types/dashboard'
import { HKO_STATION_NAMES } from '../utils/location'
import { getAppModeInfo, validateCommuteTimeRanges } from '../utils/time'

interface SettingsModalProps {
  open: boolean
  settings: UserSettings
  scheduledTab: TabId
  onChange: (next: UserSettings) => void
  onReset: () => void
  onClose: () => void
}

const BUFFER_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const
const REFRESH_OPTIONS = [15, 20, 30, 60] as const

const WEEKDAY_OPTIONS = [
  { day: 1, label: '一', fullLabel: '星期一' },
  { day: 2, label: '二', fullLabel: '星期二' },
  { day: 3, label: '三', fullLabel: '星期三' },
  { day: 4, label: '四', fullLabel: '星期四' },
  { day: 5, label: '五', fullLabel: '星期五' },
  { day: 6, label: '六', fullLabel: '星期六' },
  { day: 0, label: '日', fullLabel: '星期日' },
] as const

export function SettingsModal({
  open,
  settings,
  scheduledTab,
  onChange,
  onReset,
  onClose,
}: SettingsModalProps) {
  // Holds unapplied draft ranges ONLY while there is a validation/overlap error
  const [draftSchedule, setDraftSchedule] = useState<{
    workTimeRange: TimeRange
    homeTimeRange: TimeRange
  } | null>(null)

  const workRange = draftSchedule?.workTimeRange ?? settings.workTimeRange
  const homeRange = draftSchedule?.homeTimeRange ?? settings.homeTimeRange
  const scheduleError = validateCommuteTimeRanges(workRange, homeRange)

  const handleClose = useCallback(() => {
    setDraftSchedule(null)
    onClose()
  }, [onClose])

  const handleReset = useCallback(() => {
    setDraftSchedule(null)
    onReset()
  }, [onReset])

  const updateScheduleRange = (
    target: 'workTimeRange' | 'homeTimeRange',
    field: 'start' | 'end',
    value: string,
  ) => {
    if (!value) return
    const nextWork: TimeRange =
      target === 'workTimeRange' ? { ...workRange, [field]: value } : workRange
    const nextHome: TimeRange =
      target === 'homeTimeRange' ? { ...homeRange, [field]: value } : homeRange

    const err = validateCommuteTimeRanges(nextWork, nextHome)
    if (err) {
      setDraftSchedule({ workTimeRange: nextWork, homeTimeRange: nextHome })
    } else {
      setDraftSchedule(null)
      onChange({
        ...settings,
        workTimeRange: nextWork,
        homeTimeRange: nextHome,
      })
    }
  }

  useEffect(() => {
    if (!open) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose()
    }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [open, handleClose])

  if (!open) return null

  const timeInputClass = (hasError: boolean) =>
    `font-tabular min-h-[38px] w-full rounded-lg border px-2.5 text-sm font-semibold outline-none transition ${
      hasError
        ? 'border-rose-400 bg-rose-50/70 text-rose-900 focus:border-rose-500 dark:border-rose-500/70 dark:bg-rose-950/30 dark:text-rose-100'
        : 'border-slate-200 bg-white text-slate-800 focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-100'
    }`

  return (
    <div
      id="settings-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={handleClose}
    >
      <div
        className="flex max-h-[88dvh] w-full max-w-md flex-col rounded-t-3xl bg-white p-5 pb-[calc(env(safe-area-inset-bottom)+20px)] shadow-2xl dark:border dark:border-slate-800 dark:bg-[#131924] sm:rounded-3xl sm:pb-5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag Handle (mobile visual cue) */}
        <div className="mx-auto mb-3 h-1 w-10 shrink-0 rounded-full bg-slate-200 dark:bg-slate-700 sm:hidden" />

        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4.5 w-4.5 text-sky-600 dark:text-sky-400" />
            <h2
              id="settings-modal-title"
              className="text-base font-bold text-slate-900 dark:text-white"
            >
              個人化設定
            </h2>
          </div>
          <button
            id="settings-close-btn"
            type="button"
            onClick={handleClose}
            aria-label="關閉設定"
            className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-600 transition hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 flex-1 space-y-5 overflow-y-auto pr-0.5">
          {/* 1. Auto-switch commute schedule */}
          <div>
            <div className="flex items-center justify-between gap-2">
              <label className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-800 dark:text-slate-100">
                <CalendarClock className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                返工／收工自動切換時段
              </label>
              <span
                className={`rounded-lg px-2 py-0.5 text-xs font-bold ${
                  settings.isOnLeave
                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                    : 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300'
                }`}
              >
                現時：{getAppModeInfo(scheduledTab, settings.isOnLeave).label}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              依現時香港時間自動切換至返工／收工模式，其餘時間切換為日常模式（「常用」分頁）。兩個時段不能重疊。
            </p>

            <div className="mt-2.5 space-y-2.5">
              {/* On-leave mode toggle */}
              <div
                className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 transition ${
                  settings.isOnLeave
                    ? 'border-amber-300 bg-amber-50/90 dark:border-amber-500/40 dark:bg-amber-500/10'
                    : 'border-slate-200/80 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-800/40'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
                    <Coffee
                      className={`h-3.5 w-3.5 ${
                        settings.isOnLeave
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    />
                    放假模式
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {settings.isOnLeave
                      ? '已自動切換至「放假模式」；取消後恢復返工／收工模式。'
                      : '開啟後自動切換為「放假模式」（常用分頁），暫停返工／收工切換。'}
                  </p>
                </div>
                <button
                  id="on-leave-toggle"
                  type="button"
                  role="switch"
                  aria-checked={settings.isOnLeave}
                  aria-label="放假模式"
                  onClick={() =>
                    onChange({ ...settings, isOnLeave: !settings.isOnLeave })
                  }
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                    settings.isOnLeave
                      ? 'bg-amber-500 dark:bg-amber-400'
                      : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-xs transition-transform ${
                      settings.isOnLeave ? 'translate-x-5.5' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {/* Custom workdays selector */}
              <div
                className={`rounded-xl border border-slate-200/80 bg-slate-50/80 p-2.5 transition dark:border-slate-800 dark:bg-slate-800/40 ${
                  settings.isOnLeave ? 'opacity-60' : ''
                }`}
              >
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    套用返工／收工時段的星期
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    未選日期自動轉為「常用」
                  </span>
                </div>
                <div
                  role="group"
                  aria-label="選擇套用返工／收工時段的星期"
                  className="grid grid-cols-7 gap-1.5"
                >
                  {WEEKDAY_OPTIONS.map(({ day, label, fullLabel }) => {
                    const active = settings.workDays.includes(day)
                    return (
                      <button
                        key={day}
                        id={`workday-opt-${day}`}
                        type="button"
                        aria-pressed={active}
                        aria-label={fullLabel}
                        onClick={() => {
                          const nextDays = active
                            ? settings.workDays.filter((d) => d !== day)
                            : [...settings.workDays, day].sort((a, b) => a - b)
                          onChange({ ...settings, workDays: nextDays })
                        }}
                        className={`min-h-[36px] rounded-lg text-xs font-bold transition active:scale-95 ${
                          active
                            ? 'bg-sky-600 text-white shadow-xs dark:bg-sky-500 dark:text-slate-950'
                            : 'bg-white text-slate-500 ring-1 ring-slate-200 hover:bg-slate-100 dark:bg-slate-900/70 dark:text-slate-400 dark:ring-slate-700 dark:hover:bg-slate-800'
                        }`}
                      >
                        {label}
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Work Time Range */}
              <div
                className={`rounded-xl border border-slate-200/80 bg-slate-50/80 p-2.5 transition dark:border-slate-800 dark:bg-slate-800/40 ${
                  settings.isOnLeave ? 'opacity-60' : ''
                }`}
              >
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    返工時段
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    自動轉為「返工」
                  </span>
                </div>
                <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                  <input
                    id="work-start-time"
                    type="time"
                    aria-label="返工開始時間"
                    value={workRange.start}
                    onChange={(e) =>
                      updateScheduleRange('workTimeRange', 'start', e.target.value)
                    }
                    className={timeInputClass(Boolean(scheduleError))}
                  />
                  <span className="text-xs font-bold text-slate-400">至</span>
                  <input
                    id="work-end-time"
                    type="time"
                    aria-label="返工結束時間"
                    value={workRange.end}
                    onChange={(e) =>
                      updateScheduleRange('workTimeRange', 'end', e.target.value)
                    }
                    className={timeInputClass(Boolean(scheduleError))}
                  />
                </div>
              </div>

              {/* Home Time Range */}
              <div
                className={`rounded-xl border border-slate-200/80 bg-slate-50/80 p-2.5 transition dark:border-slate-800 dark:bg-slate-800/40 ${
                  settings.isOnLeave ? 'opacity-60' : ''
                }`}
              >
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    收工時段
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    自動轉為「收工」
                  </span>
                </div>
                <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                  <input
                    id="home-start-time"
                    type="time"
                    aria-label="收工開始時間"
                    value={homeRange.start}
                    onChange={(e) =>
                      updateScheduleRange('homeTimeRange', 'start', e.target.value)
                    }
                    className={timeInputClass(Boolean(scheduleError))}
                  />
                  <span className="text-xs font-bold text-slate-400">至</span>
                  <input
                    id="home-end-time"
                    type="time"
                    aria-label="收工結束時間"
                    value={homeRange.end}
                    onChange={(e) =>
                      updateScheduleRange('homeTimeRange', 'end', e.target.value)
                    }
                    className={timeInputClass(Boolean(scheduleError))}
                  />
                </div>
              </div>

              {scheduleError && (
                <div
                  id="schedule-error-msg"
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 dark:border-rose-500/40 dark:bg-rose-950/40 dark:text-rose-300"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{scheduleError}</span>
                </div>
              )}

              {/* HK Public Holiday override toggle */}
              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/60 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-800/30">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  香港公眾假期自動轉為「常用」
                </span>
                <input
                  id="holiday-auto-common-toggle"
                  type="checkbox"
                  checked={settings.holidayAutoCommon}
                  onChange={(e) =>
                    onChange({
                      ...settings,
                      holidayAutoCommon: e.target.checked,
                    })
                  }
                  className="h-4 w-4 accent-sky-600"
                />
              </label>
            </div>
          </div>

          {/* 2. Door-to-stop buffer time (1-10 min) */}
          <div>
            <div className="flex items-center justify-between gap-2">
              <label className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-800 dark:text-slate-100">
                <Footprints className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                出門緩衝時間
              </label>
              <span className="font-tabular rounded-lg bg-sky-50 px-2 py-0.5 text-xs font-bold text-sky-700 dark:bg-sky-500/15 dark:text-sky-300">
                {settings.bufferMinutes} 分鐘
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              計入穿鞋、等電梯與過馬路時間。有定位時疊加於 GPS 步行時間；無定位時直接以此時間評估能否趕上下一班。
            </p>
            <div
              role="radiogroup"
              aria-label="選擇出門緩衝分鐘數"
              className="mt-2.5 grid grid-cols-5 gap-1.5"
            >
              {BUFFER_OPTIONS.map((min) => {
                const selected = settings.bufferMinutes === min
                return (
                  <button
                    key={min}
                    id={`buffer-opt-${min}`}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => onChange({ ...settings, bufferMinutes: min })}
                    className={`font-tabular min-h-[40px] rounded-xl text-xs font-bold transition active:scale-95 ${
                      selected
                        ? 'bg-sky-600 text-white shadow-xs dark:bg-sky-500 dark:text-slate-950'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {min} 分鐘
                  </button>
                )
              })}
            </div>
          </div>

          {/* 3. Auto-refresh interval */}
          <div>
            <label className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-800 dark:text-slate-100">
              <Clock className="h-4 w-4 text-sky-600 dark:text-sky-400" />
              巴士班次自動刷新間隔
            </label>
            <div
              role="radiogroup"
              aria-label="選擇自動刷新間隔"
              className="mt-2 grid grid-cols-4 gap-2"
            >
              {REFRESH_OPTIONS.map((sec) => {
                const selected = settings.refreshIntervalSeconds === sec
                return (
                  <button
                    key={sec}
                    id={`refresh-opt-${sec}`}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() =>
                      onChange({ ...settings, refreshIntervalSeconds: sec })
                    }
                    className={`font-tabular min-h-[38px] rounded-xl text-xs font-bold transition active:scale-95 ${
                      selected
                        ? 'bg-sky-600 text-white shadow-xs dark:bg-sky-500 dark:text-slate-950'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {sec} 秒
                  </button>
                )
              })}
            </div>
          </div>

          {/* 4. HKO Weather Station */}
          <div>
            <label
              htmlFor="weather-station-select"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-800 dark:text-slate-100"
            >
              <MapPin className="h-4 w-4 text-sky-600 dark:text-sky-400" />
              天文台天氣測站
            </label>
            <select
              id="weather-station-select"
              value={settings.weatherStationMode}
              onChange={(e) =>
                onChange({ ...settings, weatherStationMode: e.target.value })
              }
              className="mt-2 min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-800 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100"
            >
              <option value="auto">自動（依現時定位，無定位時預設沙田）</option>
              {HKO_STATION_NAMES.map((st) => (
                <option key={st} value={st}>
                  固定：{st}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="mt-5 flex shrink-0 items-center justify-between gap-3 border-t border-slate-100 pt-3.5 dark:border-slate-800">
          <button
            id="settings-reset-btn"
            type="button"
            onClick={handleReset}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            恢復預設
          </button>

          <button
            id="settings-done-btn"
            type="button"
            disabled={Boolean(scheduleError)}
            onClick={handleClose}
            className={`min-h-[40px] flex-1 max-w-[160px] rounded-xl px-4 text-sm font-bold transition ${
              scheduleError
                ? 'cursor-not-allowed bg-slate-200 text-slate-400 dark:bg-slate-800 dark:text-slate-500'
                : 'bg-sky-600 text-white hover:bg-sky-700 active:scale-[0.98] dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400'
            }`}
          >
            完成
          </button>
        </div>
      </div>
    </div>
  )
}
