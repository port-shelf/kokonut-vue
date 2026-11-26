export type Mode = 'idle' | 'recording' | 'review'

export const BAR_COUNT = 48
// One extra bar waits off the right edge, so the row can slide a full bar
// before the samples shift and nothing pops in.
export const BAR_IDS = Array.from({ length: BAR_COUNT + 1 }, (_, i) => `bar-${i}`)
export const BAR_PITCH = 5 // bar width + gap, px
// A new sample enters on the right this often, so the history scrolls at
// BAR_PITCH / SAMPLE_MS px per ms.
export const SAMPLE_MS = 70
export const REST_LEVEL = 0.12
// Shape shown under reduced motion: still bars, no scrolling.
export const STILL_LEVELS = BAR_IDS.map(
  (_, i) => 0.25 + 0.5 * Math.abs(Math.sin(i * 0.55) * Math.cos(i * 0.21)),
)
export const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)'
export const EDGE_MASK
  = 'linear-gradient(to right, transparent, black 18%, black 92%, transparent)'

/**
 * Speech-like level without a microphone: syllables at about 4-5 per second,
 * grouped into words and phrases with pauses between them.
 */
export function createVoiceSimulator(): (time: number) => number {
  let speaking = false
  let switchAt = 0
  let gate = 0
  return (time: number): number => {
    if (time >= switchAt) {
      speaking = !speaking
      switchAt
        = time
          + (speaking ? 700 + Math.random() * 1600 : 180 + Math.random() * 500)
    }
    // The gate eases in and out, so words swell and fade instead of cutting.
    gate += ((speaking ? 1 : 0) - gate) * 0.35
    const t = time / 1000
    const syllable = Math.abs(
      Math.sin(t * Math.PI * 4.4 + Math.sin(t * 1.7) * 2),
    )
    const grain = 0.65 + Math.random() * 0.35
    return REST_LEVEL + gate * syllable * grain * (1 - REST_LEVEL)
  }
}

/** Squeezes a whole take into BAR_COUNT bars, keeping each slice's peak. */
export function condense(take: number[]): number[] {
  if (take.length === 0) {
    return STILL_LEVELS.slice(0, BAR_COUNT)
  }
  return Array.from({ length: BAR_COUNT }, (_, i) => {
    const from = Math.floor((i / BAR_COUNT) * take.length)
    const to = Math.max(
      from + 1,
      Math.floor(((i + 1) / BAR_COUNT) * take.length),
    )
    return Math.max(REST_LEVEL, ...take.slice(from, to))
  })
}

export function formatTime(seconds: number): string {
  const whole = Math.floor(seconds)
  const mins = Math.floor(whole / 60)
  const secs = whole % 60
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
}

export function setScales(
  bars: (HTMLSpanElement | null)[],
  levels: readonly number[],
): void {
  bars.forEach((bar, i) => {
    if (bar) {
      bar.style.transform = `scaleY(${(levels[i] ?? REST_LEVEL).toFixed(3)})`
    }
  })
}

export type Face = 'mic' | 'stop' | 'play' | 'pause'

export function mainLabelFor(mode: Mode, playing: boolean): string {
  if (mode === 'recording') {
    return 'Stop recording'
  }
  if (mode === 'review') {
    return playing ? 'Pause playback' : 'Play recording'
  }
  return 'Start recording'
}

export function timerText(
  mode: Mode,
  seconds: number,
  duration: number,
  playing: boolean,
  playhead: number,
): string {
  if (mode === 'review') {
    return formatTime(playing || playhead > 0 ? playhead : duration)
  }
  return formatTime(mode === 'recording' ? seconds : 0)
}
