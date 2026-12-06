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

export interface WeatherData {
  temperature: number | null
  station: string
  minTemp: number | null
  maxTemp: number | null
  iconCode: number | null
  humidity: number | null
  warnings: WeatherWarning[]
  forecast3Days: ForecastDay[]
  updateTime: string | null
}

export type CatchStatus = 'comfortable' | 'hurry' | 'miss_next_ok' | 'miss'

export interface CatchAssessment {
  status: CatchStatus
  walkMinutes: number
  distanceText: string
  label: string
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
