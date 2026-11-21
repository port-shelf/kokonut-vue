// How much wider the bar under the pointer gets, and how far the swell
// spreads, in bars.
export const MAGNIFY = 5
export const SPREAD = 2.4
// Bars ease toward their width at this rate, per second.
export const EASE = 18
export const DAY = 86_400_000

export type DayStatus = 'up' | 'degraded' | 'down' | 'none'

export interface IncidentUpdate {
  /** HH:MM, local to the status page. */
  time: string
  label: string
  note?: string
}

export interface Incident {
  title: string
  status: Exclude<DayStatus, 'up' | 'none'>
  /** Minutes of impact that day. */
  minutes: number
  updates: IncidentUpdate[]
}

export interface UptimeService {
  name: string
  /** Incidents by day index, 0 being the oldest day shown. */
  incidents?: Record<number, Incident>
  /** Days with no data (before the service existed), from the start. */
  missing?: number
}

export interface DayIncident { service: string, incident: Incident }

export function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v))
}

export function formatDay(ms: number): string {
  return new Date(ms).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
}

export function statusOf(service: UptimeService, day: number): DayStatus {
  if (day < (service.missing ?? 0)) {
    return 'none'
  }
  return service.incidents?.[day]?.status ?? 'up'
}

/** Downtime counts in full, degraded time at half. */
export function uptimeOf(service: UptimeService, days: number): number {
  const tracked = days - (service.missing ?? 0)
  let lost = 0
  for (const incident of Object.values(service.incidents ?? {})) {
    lost += incident.minutes * (incident.status === 'down' ? 1 : 0.5)
  }
  return 100 * (1 - lost / (tracked * 1440))
}

/** Target widths: a swell around the focus, flat without one. */
export function swell(count: number, focus: number | null, out: Float64Array): Float64Array {
  for (let i = 0; i < count; i++) {
    out[i]
      = focus === null
        ? 1
        : 1 + MAGNIFY * Math.exp(-(((i - focus) / SPREAD) ** 2))
  }
  return out
}

/** The bar under x (0 to 1) when bars have these widths. */
export function barAt(weights: Float64Array, x: number): number {
  let total = 0
  for (const w of weights) {
    total += w
  }
  let at = x * total
  for (let i = 0; i < weights.length; i++) {
    at -= weights[i]
    if (at <= 0) {
      return i
    }
  }
  return weights.length - 1
}

export function incidentsOn(services: UptimeService[], day: number): DayIncident[] {
  return services.flatMap((s) => {
    const incident = s.incidents?.[day]
    return incident ? [{ service: s.name, incident }] : []
  })
}

export function describeDay(list: DayIncident[]): string {
  const first = list[0]
  if (!first) {
    return 'No incidents'
  }
  const how = first.incident.status === 'down' ? 'down' : 'degraded'
  const more = list.length > 1 ? `, +${list.length - 1} more` : ''
  return `${first.service} ${how} for ${first.incident.minutes} min${more}`
}

export const BAR_COLOR: Record<DayStatus, string> = {
  up: 'bg-emerald-500 dark:bg-emerald-400',
  degraded: 'bg-amber-400 dark:bg-amber-300',
  down: 'bg-rose-500 dark:bg-rose-400',
  none: 'bg-zinc-200 dark:bg-zinc-800',
}

export const STATUS_TEXT: Record<DayStatus, string> = {
  up: 'Operational',
  degraded: 'Degraded',
  down: 'Outage',
  none: 'No data',
}
