import { useEffect } from 'react'
import {
  Clock,
  Footprints,
  MapPin,
  RotateCcw,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import type { UserSettings } from '../types/dashboard'
import { HKO_STATION_NAMES } from '../utils/location'

interface SettingsModalProps {
  open: boolean
  settings: UserSettings
  onChange: (next: UserSettings) => void
  onReset: () => void
  onClose: () => void
}

const BUFFER_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const
const REFRESH_OPTIONS = [15, 20, 30, 60] as const

export function SettingsModal({
  open,
  settings,
  onChange,
  onReset,
  onClose,
}: SettingsModalProps) {
  useEffect(() => {
    if (!open) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      id="settings-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-t-3xl bg-white p-5 pb-[calc(env(safe-area-inset-bottom)+20px)] shadow-2xl dark:border dark:border-slate-800 dark:bg-[#131924] sm:rounded-3xl sm:pb-5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag Handle (mobile visual cue) */}
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-200 dark:bg-slate-700 sm:hidden" />

        {/* Header */}
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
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
            onClick={onClose}
            aria-label="關閉設定"
            className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-600 transition hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-5">
          {/* 1. Door-to-stop buffer time (1-8 min) */}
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
              計入穿鞋、等電梯與過馬路時間。有定位時疊加於 GPS 步行時間；無定位時直接以此時間評估能否趕上首班車。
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

          {/* 2. Auto-refresh interval */}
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

          {/* 3. HKO Weather Station */}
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
        <div className="mt-6 flex items-center justify-between gap-3 border-t border-slate-100 pt-3.5 dark:border-slate-800">
          <button
            id="settings-reset-btn"
            type="button"
            onClick={onReset}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            恢復預設
          </button>

          <button
            id="settings-done-btn"
            type="button"
            onClick={onClose}
            className="min-h-[40px] flex-1 max-w-[160px] rounded-xl bg-sky-600 px-4 text-sm font-bold text-white transition hover:bg-sky-700 active:scale-[0.98] dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
          >
            完成
          </button>
        </div>
      </div>
    </div>
  )
}
