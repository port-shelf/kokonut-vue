import type { NowPlayingTrack } from '.'

export const DEFAULT_TRACKS: NowPlayingTrack[] = [
  { title: 'Low Tide', artist: 'Pale Harbor', duration: 192, artwork: 0 },
  { title: 'Static Bloom', artist: 'Juniper Wire', duration: 167, artwork: 1 },
  {
    title: 'Night Signal',
    artist: 'The Quiet Hours',
    duration: 245,
    artwork: 2,
  },
]

export const DOT_GRID = Array.from({ length: 25 }, (_, i) => ({
  x: 26 + (i % 5) * 12,
  y: 26 + Math.floor(i / 5) * 12,
  lit: i === 8,
}))

export const GROOVES = [28, 31, 34, 37, 40, 43, 46]
