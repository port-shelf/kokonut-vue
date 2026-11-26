export type Status = 'waiting' | 'picking' | 'joined' | 'stayed'

export const EASE_OUT = [0.23, 1, 0.32, 1] as [number, number, number, number]
export const EASE_IN_OUT = [0.77, 0, 0.175, 1] as [number, number, number, number]
export const EASE_DRAWER = [0.32, 0.72, 0, 1] as [number, number, number, number]
export const TYPING_MS = 1600
/** How long the picked agent is shown before they join. */
export const PICK_MS = 900
/** How long the agent avatar takes to fly into the joined line, in s. */
export const FLIGHT_S = 0.5

export function place(n: number): string {
  if (n <= 1) {
    return 'Next in line'
  }
  const suffix = ({ 2: 'nd', 3: 'rd' } as Record<number, string>)[n] ?? 'th'
  return `${n}${suffix} in line`
}

export const DEMO = {
  prompt: 'I got charged twice for October',
  message:
    'I can see both charges. Refunds need someone on the billing team, so I’m handing you over with the details.',
  reply:
    'Hi Mara, Nora here. I can see the duplicate and I’ve refunded $24.00. It’ll be back on your card in 3 to 5 days.',
}

export interface Shown {
  prompt?: string
  message?: string
  reply?: string
}

/** The chat text around the card: the demo's only when it's the demo. */
export function shownText(text: Shown, isDemo: boolean): Shown {
  if (!isDemo) {
    return text
  }
  return {
    prompt: text.prompt ?? DEMO.prompt,
    message: text.message ?? DEMO.message,
    reply: text.reply ?? DEMO.reply,
  }
}
