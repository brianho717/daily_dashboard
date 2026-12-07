export type BusCompany = 'KMB' | 'CTB' | 'NLB'
export type BusDirection = 'O' | 'I'
export type TabId = 'commute_to_work' | 'commute_home' | 'holiday'
export type DepartureRegion = '香港島' | '九龍' | '新界' | '大嶼山'

export interface BusRouteConfig {
  id: string
  company: BusCompany
  route: string
  stopId: string
  stopName: string
  stopCode?: string
  direction: BusDirection
  serviceType?: number
  nlbRouteId?: string
  destinationLabel: string
  fare?: string
  stopLat?: number
  stopLng?: number
  note?: string
}

export interface LocationConfig {
  id: string
  name: string
  departureRegion?: DepartureRegion
  lat?: number
  lng?: number
  routes: BusRouteConfig[]
}

export type GeoStatus = 'locating' | 'located' | 'denied' | 'unavailable'

export interface UserLocationInfo {
  status: GeoStatus
  lat: number | null
  lng: number | null
  region: DepartureRegion | null
  district: string | null
  isOutsideHk?: boolean
}

export interface NearbySuggestion {
  location: LocationConfig
  distanceMeters: number
  distanceText: string
}

export interface TabConfig {
  id: TabId
  label: string
  shortLabel: string
  locations: LocationConfig[]
}

export interface WeatherConfig {
  station: string
  fallbackStation: string
}

export interface DashboardConfig {
  appTitle: string
  refreshIntervalSeconds: number
  weather: WeatherConfig
  tabs: TabConfig[]
}

export interface WeatherWarning {
  code: string
  name: string
  type?: string
  issueTime?: string
}

export interface ForecastDay {
  dateLabel: string
  weekday: string
  iconCode: number | null
  minTemp: number | null
  maxTemp: number | null
  psr: string | null
}

export type AirQualityTone =
  | 'good'
  | 'moderate'
  | 'sensitive'
  | 'unhealthy'
  | 'very_unhealthy'

export interface AirQualityData {
  aqi: number
  pm25: number | null
  levelLabel: string
  tone: AirQualityTone
}

export interface WeatherData {
  temperature: number | null
  station: string
  minTemp: number | null
  maxTemp: number | null
  iconCode: number | null
  humidity: number | null
  airQuality: AirQualityData | null
  warnings: WeatherWarning[]
  forecast3Days: ForecastDay[]
  updateTime: string | null
}

export type CatchStatus = 'comfortable' | 'hurry' | 'miss_next_ok' | 'miss'
export type SingleArrivalCatchStatus = 'comfortable' | 'hurry' | 'miss'

export interface ArrivalCatchInfo {
  index: number
  minutes: number
  status: SingleArrivalCatchStatus
  shortLabel: string
}

export interface CatchAssessment {
  status: CatchStatus
  mode: 'gps_plus_buffer' | 'buffer_only'
  gpsWalkMinutes: number | null
  bufferMinutes: number
  totalMinutes: number
  distanceText: string | null
  label: string
  perArrival: ArrivalCatchInfo[]
}

export interface TimeRange {
  start: string // HH:MM (24-hour)
  end: string   // HH:MM (24-hour)
}

export interface UserSettings {
  bufferMinutes: number
  refreshIntervalSeconds: number
  weatherStationMode: string
  workTimeRange: TimeRange
  homeTimeRange: TimeRange
  workDays: number[] // 0 = Sun, 1 = Mon, ..., 6 = Sat
  holidayAutoCommon: boolean
  isOnLeave: boolean
}

export interface BusEtaArrival {
  etaSeq: number
  eta: string | null
  minutes: number | null
  clockTime: string | null
  remark: string
}

export interface BusRouteEtaResult {
  config: BusRouteConfig
  arrivals: BusEtaArrival[]
  apiDestination: string | null
  dataTimestamp: string | null
  error: string | null
}

export interface RouteStopOption {
  seq: number
  stopId: string
  stopName: string
  lat: number
  lng: number
  distanceMeters: number
}

export interface ResolvedStopInfo {
  stopId: string
  stopName: string
  stopLat: number | null
  stopLng: number | null
  isAutoNearest: boolean
  isManualOverride: boolean
  defaultStopName: string
  candidates: RouteStopOption[]
}
