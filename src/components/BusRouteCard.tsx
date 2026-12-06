import { AlertCircle, Clock, Info } from 'lucide-react'
import type { BusEtaArrival, BusRouteEtaResult } from '../types/dashboard'

interface BusRouteCardProps {
  result: BusRouteEtaResult
  loading: boolean
  index: number
}

function formatMinutesLabel(arrival: BusEtaArrival): {
  value: string
  unit: string
  urgent: boolean
} {
  if (arrival.minutes === null) {
    return { value: '--', unit: '', urgent: false }
  }
  if (arrival.minutes <= 0) {
    return { value: '即將到達', unit: '', urgent: true }
  }
  return {
    value: String(arrival.minutes),
    unit: '分鐘',
    urgent: arrival.minutes <= 3,
  }
}

export function BusRouteCard({ result, loading, index }: BusRouteCardProps) {
  const { config, arrivals, error } = result
  const company = config.company
  const badgeClasses =
    company === 'KMB'
      ? 'bg-[#D92B2B] text-white'
      : company === 'NLB'
        ? 'bg-[#15803D] text-white'
        : 'bg-[#F5B800] text-slate-950'
  const operatorLabel =
    company === 'KMB' ? '九巴' : company === 'NLB' ? '嶼巴' : '城巴'

  const validArrivals = arrivals.filter((a) => a.eta !== null)
  const remarkOnly = arrivals.find((a) => a.eta === null && a.remark)?.remark
  const primary = validArrivals[0] ?? null
  const secondary = validArrivals.slice(1, 3)

  const primaryDisplay = primary ? formatMinutesLabel(primary) : null

  return (
    <article
      style={{ animationDelay: `${index * 40}ms` }}
      className="surface-card animate-card-in rounded-2xl p-4 transition-opacity"
    >
      <div className="flex items-start justify-between gap-3">
        {/* Left: Route Badge + Stop & Destination */}
        <div className="flex min-w-0 items-start gap-3">
          {/* Operator Route Badge */}
          <div className="flex shrink-0 flex-col items-center">
            <div
              className={`font-tabular relative flex h-11 min-w-[64px] items-center justify-center overflow-hidden rounded-xl px-2.5 text-lg font-extrabold tracking-tight shadow-xs ${badgeClasses}`}
            >
              <span>{config.route}</span>
              {company === 'CTB' && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-1 bg-[#0055A5]"
                />
              )}
            </div>
            <span className="mt-1 text-[11px] font-semibold tracking-wide text-slate-400 dark:text-slate-500">
              {operatorLabel}
            </span>
          </div>

          {/* Stop Name, Fare & Direction */}
          <div className="min-w-0 pt-0.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <h2 className="truncate text-[15px] font-bold text-slate-900 dark:text-slate-100">
                {config.stopName}
              </h2>
              {config.stopCode && (
                <span className="font-tabular rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                  {config.stopCode}
                </span>
              )}
              {config.fare && (
                <span className="font-tabular rounded-md bg-emerald-50 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                  {config.fare}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs font-medium text-slate-500 dark:text-slate-400">
              {config.destinationLabel}
            </p>
            {config.note && (
              <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-slate-400 dark:text-slate-500">
                <Info className="h-3 w-3 shrink-0" />
                <span>{config.note}</span>
              </p>
            )}
          </div>
        </div>

        {/* Right: Primary Next Bus ETA */}
        <div className="shrink-0 text-right">
          {loading && !primary && !error ? (
            <div className="flex flex-col items-end gap-1.5 pt-1">
              <div className="h-7 w-16 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-700" />
              <div className="h-3.5 w-11 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
            </div>
          ) : error ? (
            <div className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2 py-1 text-xs font-semibold text-rose-600 dark:bg-rose-500/15 dark:text-rose-400">
              <AlertCircle className="h-3.5 w-3.5" />
              <span>連線失敗</span>
            </div>
          ) : primary && primaryDisplay ? (
            <div className="flex flex-col items-end">
              <div className="flex items-baseline justify-end gap-1">
                <span
                  className={`font-tabular leading-none font-extrabold tracking-tight ${
                    primaryDisplay.unit
                      ? 'text-[28px]'
                      : 'text-[18px] py-1'
                  } ${
                    primaryDisplay.urgent
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-slate-900 dark:text-white'
                  }`}
                >
                  {primaryDisplay.value}
                </span>
                {primaryDisplay.unit && (
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {primaryDisplay.unit}
                  </span>
                )}
              </div>
              <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                {primary.clockTime && (
                  <span className="font-tabular font-semibold">{primary.clockTime}</span>
                )}
                {primary.remark && (
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                    {primary.remark}
                  </span>
                )}
              </div>
            </div>
          ) : (
            <div className="pt-1 text-right">
              <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                <Clock className="h-3.5 w-3.5" />
                <span>暫無班次</span>
              </span>
              {remarkOnly && (
                <p className="mt-1 max-w-[140px] text-[11px] text-slate-400 dark:text-slate-500">
                  {remarkOnly}
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Upcoming 2nd & 3rd Bus Strip */}
      {secondary.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-slate-100 pt-2.5 text-xs dark:border-slate-800/90">
          <span className="font-medium text-slate-400 dark:text-slate-500">後續班次</span>
          {secondary.map((item, idx) => {
            const label = formatMinutesLabel(item)
            return (
              <div
                key={item.etaSeq}
                className="font-tabular inline-flex items-baseline gap-1 text-slate-700 dark:text-slate-300"
              >
                <span className="text-[11px] text-slate-400 dark:text-slate-500">
                  #{idx + 2}
                </span>
                <span className="font-bold">
                  {label.unit ? `${label.value} 分鐘` : label.value}
                </span>
                {item.clockTime && (
                  <span className="text-slate-400 dark:text-slate-500">
                    · {item.clockTime}
                  </span>
                )}
              </div>
            )
          })}
        </div>
      )}
    </article>
  )
}
