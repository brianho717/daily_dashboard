import {
  AlertCircle,
  ChevronDown,
  Clock,
  ExternalLink,
  Footprints,
  Info,
  LocateFixed,
  Navigation,
  RotateCcw,
  Zap,
} from 'lucide-react'
import type {
  BusEtaArrival,
  BusRouteEtaResult,
  ResolvedStopInfo,
  RouteStopOption,
  UserLocationInfo,
} from '../types/dashboard'
import {
  evaluateCatchability,
  evaluateSingleArrivalCatch,
  formatDistance,
} from '../utils/location'

interface BusRouteCardProps {
  result: BusRouteEtaResult
  loading: boolean
  index: number
  isFastest?: boolean
  isExpanded?: boolean
  onToggleExpand?: () => void
  distanceMeters?: number | null
  bufferMinutes?: number
  stopLat?: number | null
  stopLng?: number | null
  userLocation?: UserLocationInfo
  resolvedStop?: ResolvedStopInfo | null
  onSelectStopOverride?: (stop: RouteStopOption | 'default') => void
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

export function BusRouteCard({
  result,
  loading,
  index,
  isFastest = false,
  isExpanded = false,
  onToggleExpand,
  distanceMeters = null,
  bufferMinutes = 2,
  stopLat = null,
  stopLng = null,
  userLocation,
  resolvedStop = null,
  onSelectStopOverride,
}: BusRouteCardProps) {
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

  const validArrivals = arrivals.filter((a) => a.eta !== null && a.minutes !== null)
  const remarkOnly = arrivals.find((a) => (a.eta === null || a.minutes === null) && a.remark)?.remark
  const primary = validArrivals[0] ?? null
  const secondary = validArrivals.slice(1, 3)

  const primaryDisplay = primary ? formatMinutesLabel(primary) : null
  const catchAssessment =
    !error && validArrivals.length > 0
      ? evaluateCatchability(distanceMeters, validArrivals, bufferMinutes)
      : null

  const catchStyle =
    catchAssessment?.status === 'comfortable'
      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
      : catchAssessment?.status === 'hurry'
        ? 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300'
        : 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'

  const effectiveStopLat = resolvedStop?.stopLat ?? config.stopLat ?? stopLat
  const effectiveStopLng = resolvedStop?.stopLng ?? config.stopLng ?? stopLng
  const hasStopCoords =
    typeof effectiveStopLat === 'number' && typeof effectiveStopLng === 'number'
  const hasUserCoords =
    userLocation?.status === 'located' &&
    typeof userLocation.lat === 'number' &&
    typeof userLocation.lng === 'number'

  const embedMapUrl = hasStopCoords
    ? hasUserCoords
      ? `https://maps.google.com/maps?saddr=${userLocation.lat},${userLocation.lng}&daddr=${effectiveStopLat},${effectiveStopLng}&dirflg=w&hl=zh-TW&output=embed`
      : `https://maps.google.com/maps?q=${effectiveStopLat},${effectiveStopLng}&z=17&hl=zh-TW&output=embed`
    : null

  const googleMapsDirUrl = hasStopCoords
    ? hasUserCoords
      ? `https://www.google.com/maps/dir/?api=1&origin=${userLocation.lat},${userLocation.lng}&destination=${effectiveStopLat},${effectiveStopLng}&travelmode=walking`
      : `https://www.google.com/maps/dir/?api=1&destination=${effectiveStopLat},${effectiveStopLng}&travelmode=walking`
    : null

  const appleMapsDirUrl = hasStopCoords
    ? hasUserCoords
      ? `https://maps.apple.com/?saddr=${userLocation.lat},${userLocation.lng}&daddr=${effectiveStopLat},${effectiveStopLng}&dirflg=w`
      : `https://maps.apple.com/?daddr=${effectiveStopLat},${effectiveStopLng}&dirflg=w`
    : null

  const isSwitchedStop =
    resolvedStop !== null &&
    (resolvedStop.isAutoNearest || resolvedStop.isManualOverride)
  const showStopSwitcher =
    resolvedStop !== null &&
    (resolvedStop.candidates.length > 1 || isSwitchedStop)

  return (
    <article
      style={{ animationDelay: `${index * 40}ms` }}
      className="surface-card animate-card-in overflow-hidden rounded-2xl transition-all"
    >
      {/* Clickable Main Card Header */}
      <button
        type="button"
        onClick={() => hasStopCoords && onToggleExpand?.()}
        aria-expanded={isExpanded}
        className="w-full p-4 text-left transition-colors hover:bg-slate-50/70 active:bg-slate-100/70 dark:hover:bg-slate-800/30 dark:active:bg-slate-800/50"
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
              <span className="mt-1 text-xs font-semibold tracking-wide text-slate-400 dark:text-slate-500">
                {operatorLabel}
              </span>
            </div>

            {/* Stop Name, Fastest, Nearest Stop, Fare & Direction */}
            <div className="min-w-0 pt-0.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <h2 className="truncate text-[15px] font-bold text-slate-900 dark:text-slate-100">
                  {config.stopName}
                </h2>
                {isFastest && (
                  <span className="inline-flex items-center gap-0.5 rounded-md bg-sky-100 px-1.5 py-0.5 text-[10px] font-bold text-sky-700 dark:bg-sky-500/20 dark:text-sky-300">
                    <Zap className="h-2.5 w-2.5" />
                    最快
                  </span>
                )}
                {config.stopCode && !isSwitchedStop && (
                  <span className="font-tabular rounded-md bg-slate-100 px-1.5 py-0.5 text-xs font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                    {config.stopCode}
                  </span>
                )}
                {config.fare && (
                  <span className="font-tabular rounded-md bg-emerald-50 px-1.5 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                    {config.fare}
                  </span>
                )}
              </div>
              {resolvedStop?.isAutoNearest && (
                <div className="mt-1">
                  <span className="font-tabular inline-flex items-center gap-0.5 rounded-md bg-teal-50 px-1.5 py-0.5 text-xs font-semibold text-teal-700 dark:bg-teal-500/15 dark:text-teal-300">
                    <LocateFixed className="h-3 w-3" />
                    最近站
                    {distanceMeters !== null ? ` ${formatDistance(distanceMeters)}` : ''}
                  </span>
                </div>
              )}
              <p className="mt-0.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                {config.destinationLabel}
              </p>
              {config.note && (
                <p className="mt-1 inline-flex items-center gap-1 text-xs text-slate-400 dark:text-slate-500">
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
                      primaryDisplay.unit ? 'text-[28px]' : 'py-1 text-[18px]'
                    } ${
                      catchAssessment?.perArrival[0]?.status === 'miss'
                        ? 'text-rose-600 dark:text-rose-400'
                        : catchAssessment?.perArrival[0]?.status === 'hurry'
                          ? 'text-amber-600 dark:text-amber-400'
                          : primaryDisplay.urgent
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
                  <p className="mt-1 max-w-[140px] text-xs text-slate-400 dark:text-slate-500">
                    {remarkOnly}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Walking + Door Buffer Catchability Assessment (2 lines, no truncation) */}
        {catchAssessment && (
          <div
            className={`mt-2.5 flex flex-col gap-0.5 rounded-xl px-3 py-2 text-xs font-semibold ${catchStyle}`}
          >
            <div className="inline-flex items-center gap-1.5 opacity-90">
              <Footprints className="h-3.5 w-3.5 shrink-0" />
              <span className="font-tabular">
                {catchAssessment.mode === 'gps_plus_buffer'
                  ? catchAssessment.gpsWalkMinutes === 0
                    ? `已在車站旁（預留緩衝 ${catchAssessment.bufferMinutes} 分鐘）`
                    : `需約 ${catchAssessment.totalMinutes} 分鐘（步 ${catchAssessment.gpsWalkMinutes} + 緩衝 ${catchAssessment.bufferMinutes}）`
                  : `預留出門 ${catchAssessment.bufferMinutes} 分鐘`}
              </span>
            </div>
            <div className="pl-5 font-bold">{catchAssessment.label}</div>
          </div>
        )}

        {/* Upcoming 2nd & 3rd Bus Strip + Walking Route Hint */}
        <div className="mt-3 flex items-start justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs dark:border-slate-800/90">
          <div className="flex flex-col gap-1.5">
            {secondary.length > 0 ? (
              <>
                <span className="font-medium text-slate-400 dark:text-slate-500">
                  其他班次
                </span>
                <div className="flex flex-col gap-1">
                  {secondary.map((item, idx) => {
                    const label = formatMinutesLabel(item)
                    const arrivalCatch =
                      catchAssessment && item.minutes !== null
                        ? evaluateSingleArrivalCatch(item.minutes, catchAssessment.totalMinutes)
                        : null
                    const arrivalCatchStyle =
                      arrivalCatch?.status === 'comfortable'
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                        : arrivalCatch?.status === 'hurry'
                          ? 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300'
                          : 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
                    return (
                      <div
                        key={`${item.etaSeq}-${item.eta ?? idx}`}
                        className="font-tabular inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300"
                      >
                        <span className="text-xs text-slate-400 dark:text-slate-500">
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
                        {arrivalCatch && (
                          <span
                            className={`rounded-md px-1.5 py-0.5 text-xs font-semibold ${arrivalCatchStyle}`}
                          >
                            {arrivalCatch.shortLabel}
                          </span>
                        )}
                      </div>
                    )
                  })}
                </div>
              </>
            ) : (
              <span className="text-xs text-slate-400 dark:text-slate-500">
                點擊查看步行前往車站路線
              </span>
            )}
          </div>

          {hasStopCoords && (
            <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-sky-600 dark:text-sky-400">
              <Navigation className="h-3 w-3" />
              <span>{isExpanded ? '收起路線' : '步行路線'}</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${
                  isExpanded ? 'rotate-180' : ''
                }`}
              />
            </span>
          )}
        </div>
      </button>

      {/* Expandable Stop Switcher & Walking Directions Drawer */}
      {isExpanded && embedMapUrl && (
        <div className="border-t border-slate-100 bg-slate-50/70 px-4 pt-3 pb-4 dark:border-slate-800/90 dark:bg-slate-900/50">
          {/* Nearby Stops Switcher along this route (<= 1.5km) */}
          {showStopSwitcher && resolvedStop && onSelectStopOverride && (
            <div className="mb-3 rounded-xl border border-slate-200/80 bg-white/80 p-2.5 dark:border-slate-800 dark:bg-slate-900/70">
              <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-200">
                  <LocateFixed className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                  切換此路線附近上車站
                </span>
                {isSwitchedStop && (
                  <button
                    type="button"
                    onClick={() => onSelectStopOverride('default')}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-semibold text-sky-600 transition hover:bg-sky-50 dark:text-sky-400 dark:hover:bg-sky-500/10"
                  >
                    <RotateCcw className="h-3 w-3" />
                    預設站（{resolvedStop.defaultStopName}）
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {resolvedStop.candidates.map((cand) => {
                  const isActiveCand = cand.stopId === config.stopId
                  return (
                    <button
                      key={cand.stopId}
                      type="button"
                      onClick={() => onSelectStopOverride(cand)}
                      className={`font-tabular inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition active:scale-95 ${
                        isActiveCand
                          ? 'bg-sky-600 text-white dark:bg-sky-500 dark:text-slate-950'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      <span>{cand.stopName}</span>
                      <span
                        className={
                          isActiveCand
                            ? 'text-sky-100 dark:text-slate-900'
                            : 'text-slate-400 dark:text-slate-400'
                        }
                      >
                        {formatDistance(cand.distanceMeters)}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          <div className="mb-2 flex items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
              <Footprints className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
              <span>
                {hasUserCoords
                  ? `由現時位置步行往「${config.stopName}」`
                  : `上車車站位置：${config.stopName}`}
              </span>
            </span>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-slate-200/40 dark:border-slate-700/80 dark:bg-slate-800">
            <iframe
              title={`步行前往 ${config.stopName} 路線圖`}
              src={embedMapUrl}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="h-52 w-full border-0"
            />
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-2">
            {googleMapsDirUrl && (
              <a
                href={googleMapsDirUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-3 text-xs font-semibold text-white transition hover:bg-sky-700 active:scale-[0.98] dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
              >
                <Navigation className="h-3.5 w-3.5" />
                <span>Google Maps 步行</span>
                <ExternalLink className="h-3 w-3 opacity-80" />
              </a>
            )}
            {appleMapsDirUrl && (
              <a
                href={appleMapsDirUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-slate-200/90 px-3 text-xs font-semibold text-slate-800 transition hover:bg-slate-200 active:scale-[0.98] dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                <Footprints className="h-3.5 w-3.5" />
                <span>Apple 地圖步行</span>
                <ExternalLink className="h-3 w-3 opacity-70" />
              </a>
            )}
          </div>
        </div>
      )}
    </article>
  )
}
