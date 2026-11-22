import type { AlertCheck } from '.'

export type Phase = 'failed' | 'retrying' | 'passed' | 'deploying' | 'deployed'

export const DEMO_CHECKS: AlertCheck[] = [
  { name: 'Build', ok: true },
  { name: 'Unit tests', detail: '3 failing in auth.test.ts', ok: false },
  { name: 'Lint', ok: true },
  { name: 'Type check', detail: '2 errors in billing.ts', ok: false },
]

export function defaultChecks(): AlertCheck[] {
  return DEMO_CHECKS.map(check => ({ ...check }))
}

export const ICON_TONE: Record<Phase, string> = {
  failed: 'bg-rose-500',
  retrying: 'bg-sky-500',
  passed: 'bg-emerald-500',
  deploying: 'bg-emerald-500',
  deployed: 'bg-emerald-500',
}

export const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1]
export const DEPLOY_EASE: [number, number, number, number] = [0.33, 0.6, 0.4, 1]
export const DEPLOY_MS = 1400
