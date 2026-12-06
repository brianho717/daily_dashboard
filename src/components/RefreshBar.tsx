import { RefreshCw } from 'lucide-react'
import { formatTimeWithSeconds } from '../utils/time'

interface RefreshBarProps {
  routeCount: number
  lastUpdated: Date | null
  secondsUntilRefresh: number
  isRefreshing: boolean
  onRefresh: () => void
}

export function RefreshBar({
  routeCount,
  lastUpdated,
  secondsUntilRefresh,
  isRefreshing,
  onRefresh,
}: RefreshBarProps) {
  return (
    <div className="mt-4 mb-2.5 flex items-center justify-between gap-2 px-0.5">
      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
        <span className="font-semibold text-slate-700 dark:text-slate-300">
          {routeCount} 條路線
        </span>
        <span aria-hidden="true">·</span>
        {lastUpdated ? (
          <span className="font-tabular">
            更新於 {formatTimeWithSeconds(lastUpdated)}
          </span>
        ) : (
          <span>正在更新班次…</span>
        )}
      </div>

      <button
        id="manual-refresh-btn"
        type="button"
        onClick={onRefresh}
        disabled={isRefreshing}
        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl bg-slate-200/75 px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-200 active:scale-95 disabled:opacity-60 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
      >
        <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
        <span className="font-tabular">
          {isRefreshing ? '更新中' : `刷新 (${secondsUntilRefresh}s)`}
        </span>
      </button>
    </div>
  )
}
