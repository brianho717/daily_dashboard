import type { BusEtaArrival, BusRouteConfig, BusRouteEtaResult } from '../types/dashboard'
import { formatClockTime, getMinutesUntil } from '../utils/time'

interface RawEtaItem {
  dir?: string
  service_type?: number
  seq?: number
  dest_tc?: string
  eta_seq?: number
  eta?: string | null
  rmk_tc?: string
  data_timestamp?: string
}

interface RawEtaResponse {
  data?: RawEtaItem[]
  generated_timestamp?: string
}

interface RawNlbArrival {
  estimatedArrivalTime?: string
  routeVariantName?: string
  departed?: number
  noGPS?: number
  generateTime?: string
}

interface RawNlbResponse {
  estimatedArrivals?: RawNlbArrival[]
  message?: string
}

function buildEtaUrl(route: BusRouteConfig): string {
  if (route.company === 'KMB') {
    const serviceType = route.serviceType ?? 1
    return `https://data.etabus.gov.hk/v1/transport/kmb/eta/${encodeURIComponent(
      route.stopId,
    )}/${encodeURIComponent(route.route)}/${serviceType}`
  }
  if (route.company === 'NLB') {
    const routeId = route.nlbRouteId ?? route.route
    return `https://rt.data.gov.hk/v2/transport/nlb/stop.php?action=estimatedArrivals&routeId=${encodeURIComponent(
      routeId,
    )}&stopId=${encodeURIComponent(route.stopId)}&language=zh`
  }
  return `https://rt.data.gov.hk/v2/transport/citybus/eta/CTB/${encodeURIComponent(
    route.stopId,
  )}/${encodeURIComponent(route.route)}`
}

function normalizeNlbTimestamp(raw: string | undefined): string | null {
  if (!raw) return null
  const trimmed = raw.trim()
  if (!trimmed) return null
  // NLB returns "YYYY-MM-DD HH:mm:ss" in Hong Kong time (+08:00)
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(trimmed)) {
    return `${trimmed.replace(' ', 'T')}+08:00`
  }
  return trimmed
}

export async function fetchRouteEta(
  route: BusRouteConfig,
  signal?: AbortSignal,
): Promise<BusRouteEtaResult> {
  try {
    const res = await fetch(buildEtaUrl(route), {
      signal,
      cache: 'no-store',
    })
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`)
    }
    const now = new Date()

    if (route.company === 'NLB') {
      const payload = (await res.json()) as RawNlbResponse
      const items = (payload.estimatedArrivals ?? []).slice(0, 3)

      const arrivals: BusEtaArrival[] =
        items.length > 0
          ? items.map((item, idx) => {
              const iso = normalizeNlbTimestamp(item.estimatedArrivalTime)
              const variant = (item.routeVariantName ?? '').trim()
              const remark = variant || (item.noGPS === 1 ? '預定班次' : '')
              return {
                etaSeq: idx + 1,
                eta: iso,
                minutes: getMinutesUntil(iso, now),
                clockTime: formatClockTime(iso),
                remark,
              }
            })
          : payload.message
            ? [
                {
                  etaSeq: 1,
                  eta: null,
                  minutes: null,
                  clockTime: null,
                  remark: payload.message.trim(),
                },
              ]
            : []

      return {
        config: route,
        arrivals,
        apiDestination: null,
        dataTimestamp: normalizeNlbTimestamp(items[0]?.generateTime),
        error: null,
      }
    }

    const payload = (await res.json()) as RawEtaResponse

    const filtered = (payload.data ?? []).filter((item) => {
      if (item.dir && item.dir !== route.direction) return false
      if (
        route.company === 'KMB' &&
        route.serviceType !== undefined &&
        item.service_type !== undefined &&
        item.service_type !== route.serviceType
      ) {
        return false
      }
      return true
    })

    // On circular routes (e.g. KMB 284 at Sha Tin Central), the same stop can appear at
    // both seq=1 (boarding) and seq=12 (terminus drop-off). Keep only the boarding seq (minimum seq).
    const seqValues = filtered
      .map((item) => item.seq)
      .filter((s): s is number => typeof s === 'number')
    const boardingSeq = seqValues.length > 0 ? Math.min(...seqValues) : null
    const boardingFiltered =
      boardingSeq !== null
        ? filtered.filter((item) => item.seq === undefined || item.seq === boardingSeq)
        : filtered

    const normalized = boardingFiltered.map((item) => {
      const rawEta = typeof item.eta === 'string' ? item.eta.trim() : ''
      return {
        ...item,
        eta: rawEta.length > 0 ? rawEta : null,
      }
    })

    // Sort valid ETAs chronologically first, then keep remark-only (eta === null) entries by eta_seq
    normalized.sort((a, b) => {
      const ta = a.eta ? new Date(a.eta).getTime() : Number.POSITIVE_INFINITY
      const tb = b.eta ? new Date(b.eta).getTime() : Number.POSITIVE_INFINITY
      const validA = !Number.isNaN(ta)
      const validB = !Number.isNaN(tb)
      if (validA && validB && ta !== tb) return ta - tb
      return (a.eta_seq ?? 99) - (b.eta_seq ?? 99)
    })

    // Deduplicate by eta_seq (or identical timestamp) and keep up to 3 upcoming entries
    const seenSeq = new Set<number>()
    const unique: RawEtaItem[] = []
    for (const item of normalized) {
      const seqKey = item.eta_seq ?? unique.length + 1
      if (seenSeq.has(seqKey)) continue
      seenSeq.add(seqKey)
      unique.push(item)
      if (unique.length >= 3) break
    }

    const arrivals: BusEtaArrival[] = unique.map((item, idx) => ({
      etaSeq: item.eta_seq ?? idx + 1,
      eta: item.eta ?? null,
      minutes: getMinutesUntil(item.eta ?? null, now),
      clockTime: formatClockTime(item.eta ?? null),
      remark: (item.rmk_tc ?? '').trim(),
    }))

    return {
      config: route,
      arrivals,
      apiDestination: unique[0]?.dest_tc ?? null,
      dataTimestamp: unique[0]?.data_timestamp ?? payload.generated_timestamp ?? null,
      error: null,
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err
    }
    return {
      config: route,
      arrivals: [],
      apiDestination: null,
      dataTimestamp: null,
      error: err instanceof Error ? err.message : '無法取得班次資料',
    }
  }
}

export async function fetchLocationEtas(
  routes: BusRouteConfig[],
  signal?: AbortSignal,
): Promise<BusRouteEtaResult[]> {
  return Promise.all(routes.map((route) => fetchRouteEta(route, signal)))
}
