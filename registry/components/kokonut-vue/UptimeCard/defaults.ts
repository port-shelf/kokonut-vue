import type { UptimeService } from './uptime'

export const DEFAULT_SERVICES: UptimeService[] = [
  {
    name: 'API',
    incidents: {
      19: {
        title: 'Elevated error rates on writes',
        status: 'degraded',
        minutes: 18,
        updates: [
          { time: '14:02', label: 'Investigating', note: '5xx on POST rose to 2%.' },
          { time: '14:11', label: 'Identified', note: 'A bad config push to one region.' },
          { time: '14:20', label: 'Resolved', note: 'Rolled back; error rates normal.' },
        ],
      },
      84: {
        title: 'Slow responses in eu-west',
        status: 'degraded',
        minutes: 23,
        updates: [
          { time: '09:41', label: 'Investigating', note: 'p95 latency up 3x in eu-west.' },
          { time: '09:52', label: 'Monitoring', note: 'Added capacity to the pool.' },
          { time: '10:04', label: 'Resolved' },
        ],
      },
    },
  },
  {
    name: 'Dashboard',
    incidents: {
      43: {
        title: 'Charts failed to load',
        status: 'degraded',
        minutes: 12,
        updates: [
          { time: '18:30', label: 'Investigating' },
          { time: '18:42', label: 'Resolved', note: 'A CDN cache rule was reverted.' },
        ],
      },
    },
  },
  {
    name: 'Webhooks',
    incidents: {
      69: {
        title: 'Deliveries delayed',
        status: 'down',
        minutes: 48,
        updates: [
          { time: '02:15', label: 'Investigating', note: 'The delivery queue stopped draining.' },
          { time: '02:38', label: 'Identified', note: 'A worker deploy failed health checks.' },
          { time: '03:03', label: 'Resolved', note: 'Backlog delivered in order.' },
        ],
      },
    },
  },
  {
    name: 'Database',
    missing: 6,
    incidents: {
      27: {
        title: 'Failover to replica',
        status: 'down',
        minutes: 9,
        updates: [
          { time: '22:07', label: 'Investigating', note: 'Primary stopped accepting writes.' },
          { time: '22:16', label: 'Resolved', note: 'Promoted the replica; no data lost.' },
        ],
      },
    },
  },
]
