/*
 * Face generation
 *
 * Every avatar is a pure function of a seed string. The seed is hashed into a
 * PRNG, which picks continuous feature values (head proportions, hair, eyes,
 * brows, mouth) and a few colors from small muted palettes. Because features
 * are numbers rather than parts picked from a list, two faces can be blended,
 * which is what makes the live morph possible.
 */

export type RGB = readonly [number, number, number]

const BACKGROUNDS: readonly { name: string, rgb: RGB }[] = [
  { name: 'gray', rgb: [228, 228, 231] },
  { name: 'sand', rgb: [233, 226, 214] },
  { name: 'sage', rgb: [217, 225, 213] },
  { name: 'slate', rgb: [218, 225, 233] },
  { name: 'clay', rgb: [235, 221, 214] },
  { name: 'mist', rgb: [226, 223, 233] },
]
const SKINS: readonly RGB[] = [
  [246, 233, 222],
  [236, 210, 187],
  [214, 176, 142],
  [176, 128, 96],
  [128, 88, 66],
]
const HAIRS: readonly RGB[] = [
  [39, 39, 42],
  [63, 45, 36],
  [113, 84, 62],
  [161, 161, 170],
  [82, 82, 91],
]
const SHIRTS: readonly RGB[] = [
  [39, 39, 42],
  [82, 82, 91],
  [113, 113, 122],
  [244, 244, 245],
]
export const INK = '#18181b'

const SHAPE_KEYS = [
  'headW',
  'headH',
  'headSquare',
  'chin',
  'hairVolume',
  'hairFringe',
  'hairPart',
  'hairLength',
  'eyeGap',
  'eyeY',
  'eyeRx',
  'eyeRy',
  'browTilt',
  'browLift',
  'browWeight',
  'mouthW',
  'mouthCurve',
  'mouthOpen',
  'nose',
  'glasses',
  'cheeks',
  'shoulders',
] as const

type ShapeKey = (typeof SHAPE_KEYS)[number]

export interface Face {
  shape: Record<ShapeKey, number>
  bg: RGB
  skin: RGB
  hair: RGB
  shirt: RGB
  /** Plain-language summary, used for screen-reader labels. */
  description: string
}

function hashString(input: string): number {
  let h = 2_166_136_261
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 16_777_619)
  }

  return h >>> 0
}

function mulberry32(seed: number): () => number {
  let a = seed
  return () => {
    a = (a + 0x6D_2B_79_F5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t)
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296
  }
}

export const round2 = (v: number): number => Math.round(v * 100) / 100

function pick<T>(list: readonly T[], r: number): T {
  return list[Math.min(list.length - 1, Math.floor(r * list.length))] as T
}

function describe(shape: Face['shape'], bgName: string): string {
  let hair = 'short hair'
  if (shape.hairLength > 0.62) {
    hair = 'long hair'
  }
  else if (shape.hairVolume < 0.22) {
    hair = 'cropped hair'
  }
  let mouth = 'a slight smile'
  if (shape.mouthOpen > 0.5) {
    mouth = 'an open smile'
  }
  else if (shape.mouthCurve > 3.2) {
    mouth = 'a wide smile'
  }
  else if (shape.mouthCurve < 1) {
    mouth = 'a calm expression'
  }
  const face = shape.headSquare > 0.55 ? 'Square face' : 'Round face'
  const glasses = shape.glasses > 0.5 ? ', glasses' : ''
  return `${face}, ${hair}${glasses}, ${mouth}, on ${bgName}`
}

/** Deterministic face for a seed. Same seed, same face, server and client. */
export function createFace(seed: string): Face {
  const r = mulberry32(hashString(seed))
  const bg = pick(BACKGROUNDS, r())
  const shape: Face['shape'] = {
    headW: 18 + r() * 5,
    headH: 22 + r() * 4,
    headSquare: r(),
    chin: 0.75 + r() * 0.25,
    hairVolume: r(),
    hairFringe: r(),
    hairPart: r() * 2 - 1,
    hairLength: r() ** 1.6,
    eyeGap: 7.5 + r() * 3,
    eyeY: -2 + r() * 4,
    eyeRx: 1.7 + r() * 0.9,
    eyeRy: 1.9 + r() * 1.4,
    browTilt: -2 + r() * 4,
    browLift: 4.2 + r() * 2,
    browWeight: r() < 0.65 ? 1.3 + r() * 0.8 : 0,
    mouthW: 3.5 + r() * 3,
    mouthCurve: r() * 4.5,
    mouthOpen: r() < 0.3 ? 0.6 + r() * 0.4 : 0,
    nose: r(),
    glasses: r() < 0.25 ? 1 : 0,
    cheeks: r(),
    shoulders: r(),
  }
  for (const key of SHAPE_KEYS) {
    shape[key] = round2(shape[key])
  }
  return {
    shape,
    bg: bg.rgb,
    skin: pick(SKINS, r()),
    hair: pick(HAIRS, r()),
    shirt: pick(SHIRTS, r()),
    description: describe(shape, bg.name),
  }
}

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t

function lerpRgb(a: RGB, b: RGB, t: number): RGB {
  const c = (i: 0 | 1 | 2): number =>
    Math.max(0, Math.min(255, Math.round(lerp(a[i], b[i], t))))
  return [c(0), c(1), c(2)]
}

export function lerpFace(a: Face, b: Face, t: number): Face {
  const shape = { ...b.shape }
  for (const key of SHAPE_KEYS) {
    shape[key] = lerp(a.shape[key], b.shape[key], t)
  }
  // Colors stop at the target; only shapes may overshoot with the spring.
  const ct = Math.min(1, t)
  return {
    shape,
    bg: lerpRgb(a.bg, b.bg, ct),
    skin: lerpRgb(a.skin, b.skin, ct),
    hair: lerpRgb(a.hair, b.hair, ct),
    shirt: lerpRgb(a.shirt, b.shirt, ct),
    description: b.description,
  }
}

export function rgb(c: RGB, k = 1): string {
  return `rgb(${Math.round(c[0] * k)} ${Math.round(c[1] * k)} ${Math.round(c[2] * k)})`
}

export const n = round2

/** Rounded blob: `square` blends between an ellipse and a squircle. */
export function blobPath(
  cx: number,
  cy: number,
  w: number,
  top: number,
  bottom: number,
  square: number,
  chin = 1,
): string {
  const k = 0.552 + square * 0.28
  const kb = k * chin
  return [
    `M${n(cx)} ${n(cy - top)}`,
    `C${n(cx + k * w)} ${n(cy - top)} ${n(cx + w)} ${n(cy - k * top)} ${n(cx + w)} ${n(cy)}`,
    `C${n(cx + w)} ${n(cy + kb * bottom)} ${n(cx + kb * w)} ${n(cy + bottom)} ${n(cx)} ${n(cy + bottom)}`,
    `C${n(cx - kb * w)} ${n(cy + bottom)} ${n(cx - w)} ${n(cy + kb * bottom)} ${n(cx - w)} ${n(cy)}`,
    `C${n(cx - w)} ${n(cy - k * top)} ${n(cx - k * w)} ${n(cy - top)} ${n(cx)} ${n(cy - top)}Z`,
  ].join('')
}

export function hairFrontPath(s: Face['shape'], cx: number, cy: number): string {
  const w = s.headW
  const h = s.headH
  const v = s.hairVolume
  const temple = cy - h * 0.12
  const crown = cy - h - 1.5 - v * 4
  const side = w + 1.5 + v * 2.5
  const k = 0.552 + s.headSquare * 0.28
  const fringeY = cy - h * (0.66 - s.hairFringe * 0.36)
  const partX = cx + s.hairPart * w * 0.55
  return [
    `M${n(cx - side)} ${n(temple)}`,
    `C${n(cx - side)} ${n(cy - h * k - v * 3)} ${n(cx - k * side)} ${n(crown)} ${n(cx)} ${n(crown)}`,
    `C${n(cx + k * side)} ${n(crown)} ${n(cx + side)} ${n(cy - h * k - v * 3)} ${n(cx + side)} ${n(temple)}`,
    `L${n(cx + w - 1)} ${n(temple)}`,
    `Q${n(cx + w * 0.75)} ${n(fringeY + 1 - s.hairPart * 5)} ${n(partX)} ${n(fringeY - 2.5)}`,
    `Q${n(cx - w * 0.75)} ${n(fringeY + 1 + s.hairPart * 5)} ${n(cx - w + 1)} ${n(temple)}Z`,
  ].join('')
}

export function mouthPath(s: Face['shape'], cx: number, y: number): string {
  const curve = s.mouthCurve * 2
  const open = s.mouthOpen * 5
  return [
    `M${n(cx - s.mouthW)} ${n(y)}`,
    `Q${n(cx)} ${n(y + curve)} ${n(cx + s.mouthW)} ${n(y)}`,
    `Q${n(cx)} ${n(y + curve + open)} ${n(cx - s.mouthW)} ${n(y)}Z`,
  ].join('')
}

export interface AvatarValue {
  /** The name the faces are generated from. */
  displayName: string
  /** Which face for that name. Any integer works; each one is a new face. */
  variant: number
}

/** The seed string for a name and variant; feed it to `createFace`. */
export function avatarSeed(displayName: string, variant: number): string {
  return `${displayName.trim().toLowerCase()}:${variant}`
}

export const pad3 = (v: number): string => String(((v % 1000) + 1000) % 1000).padStart(3, '0')
