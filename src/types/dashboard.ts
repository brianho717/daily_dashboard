export type BusCompany = 'KMB' | 'CTB' | 'NLB'
export type BusDirection = 'O' | 'I'
export type TabId = 'commute_to_work' | 'commute_home' | 'holiday'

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
  note?: string
}

export interface LocationConfig {
  id: string
  name: string
  routes: BusRouteConfig[]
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

export interface WeatherData {
  temperature: number | null
  station: string
  minTemp: number | null
  maxTemp: number | null
  iconCode: number | null
  humidity: number | null
  warnings: WeatherWarning[]
  updateTime: string | null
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
