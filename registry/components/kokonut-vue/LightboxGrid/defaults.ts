import type { LightboxImage } from '.'

function unsplash(id: string, w: number, h: number): string {
  return `https://images.unsplash.com/photo-${id}?w=${w}&h=${h}&fit=crop&auto=format&q=80`
}

export const DEFAULT_IMAGES: LightboxImage[] = [
  {
    src: unsplash('1501785888041-af3ef285b470', 1600, 1067),
    alt: 'A lake below mountains',
    width: 1600,
    height: 1067,
    caption: 'Lake shore, early morning',
  },
  {
    src: unsplash('1506905925346-21bda4d32df4', 1200, 1600),
    alt: 'Peaks above the clouds',
    width: 1200,
    height: 1600,
    caption: 'Above the cloud line',
  },
  {
    src: unsplash('1470071459604-3b5ec3a7fe05', 1600, 1067),
    alt: 'Misty hills',
    width: 1600,
    height: 1067,
    caption: 'Fog over the hills',
  },
  {
    src: unsplash('1441974231531-c6227db76b6e', 1200, 1600),
    alt: 'Light through a forest',
    width: 1200,
    height: 1600,
    caption: 'Forest, late afternoon',
  },
  {
    src: unsplash('1469474968028-56623f02e42e', 1600, 1067),
    alt: 'Sun setting over a valley',
    width: 1600,
    height: 1067,
    caption: 'Valley at sunset',
  },
  {
    src: unsplash('1433086966358-54859d0ed716', 1200, 1600),
    alt: 'A waterfall',
    width: 1200,
    height: 1600,
    caption: 'Waterfall after rain',
  },
]
