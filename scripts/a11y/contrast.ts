/**
 * 对比度计算：按 Tailwind 调色板（读 tailwindcss 的 theme.css）算 WCAG 对比度，和浏览器一样在 sRGB 里叠加半透明层。
 *
 *   pnpm contrast <前景> <背景> [<更下面的背景> ...]
 *
 * 颜色写 Tailwind 名（zinc-400、white、black）、#hex 或 oklch(...)，后面可带 /透明度（zinc-900/70）。
 * 背景从上到下列出，最后一层要不透明；前景叠在合成后的背景上。
 *   pnpm contrast zinc-400 white            → 3.04
 *   pnpm contrast white/70 zinc-900         → 叠了透明度的文字
 *   pnpm contrast zinc-500 white/10 zinc-950 → 半透明底叠在深色页面上
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import process from 'node:process'

export type Rgb = [number, number, number]
export interface Rgba { rgb: Rgb, alpha: number }

const ROOT = resolve(import.meta.dirname, '../..')

let palette: Map<string, string> | undefined
function themeColors(): Map<string, string> {
  if (palette)
    return palette
  const pnpmDir = join(ROOT, 'node_modules/.pnpm')
  const dir = readdirSync(pnpmDir).find(d => d.startsWith('tailwindcss@4'))
  if (!dir)
    throw new Error('没有找到 tailwindcss@4')
  const css = readFileSync(join(pnpmDir, dir, 'node_modules/tailwindcss/theme.css'), 'utf8')
  palette = new Map([...css.matchAll(/--color-([a-z]+(?:-\d+)?):([^;]+);/g)].map(m => [m[1]!, m[2]!.trim()]))
  return palette
}

const srgbEncode = (c: number): number => c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055
const srgbDecode = (c: number): number => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
const clip = (c: number): number => Math.min(1, Math.max(0, c))

/** oklch → sRGB（0–1），超出色域的分量直接截断。 */
export function oklchToRgb(l: number, c: number, h: number): Rgb {
  const a = c * Math.cos((h * Math.PI) / 180)
  const b = c * Math.sin((h * Math.PI) / 180)
  const l_ = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m_ = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s_ = (l - 0.0894841775 * a - 1.291485548 * b) ** 3
  const r = 4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_
  const g = -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_
  const bl = -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_
  return [r, g, bl].map(v => clip(srgbEncode(v))) as Rgb
}

function parseValue(value: string): Rgb {
  const v = value.trim()
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(v)
  if (hex) {
    const h = hex[1]!.length === 3 ? [...hex[1]!].map(x => x + x).join('') : hex[1]!
    return [0, 2, 4].map(i => Number.parseInt(h.slice(i, i + 2), 16) / 255) as Rgb
  }
  // 色相写 none 表示没有色相（Tailwind 的 zinc-50 是 oklch(98.5% 0 none)），按 0 算。
  const ok = /^oklch\(\s*([\d.]+)(%?)\s+([\d.]+)\s+([\d.]+|none)\s*\)$/.exec(v)
  if (ok)
    return oklchToRgb(Number(ok[1]) / (ok[2] ? 100 : 1), Number(ok[3]), ok[4] === 'none' ? 0 : Number(ok[4]))
  const named = themeColors().get(v)
  if (named)
    return parseValue(named)
  throw new Error(`认不出的颜色：${value}`)
}

/** 解析 `zinc-400`、`white/70`、`#fff`、`oklch(...)/50`。 */
export function parseColor(input: string): Rgba {
  const slash = /^(.*?)\/(\d+(?:\.\d+)?)$/.exec(input)
  return slash
    ? { rgb: parseValue(slash[1]!), alpha: Number(slash[2]) / 100 }
    : { rgb: parseValue(input), alpha: 1 }
}

/** 从上到下的层叠在一起（sRGB 编码值上线性混合，和浏览器一致），最后一层必须不透明。 */
export function composite(layers: Rgba[]): Rgb {
  const bottom = layers.at(-1)
  if (!bottom || bottom.alpha !== 1)
    throw new Error('最下面一层要不透明')
  let rgb = bottom.rgb
  for (const layer of layers.slice(0, -1).reverse())
    rgb = rgb.map((c, i) => layer.rgb[i]! * layer.alpha + c * (1 - layer.alpha)) as Rgb
  return rgb
}

export function luminance(rgb: Rgb): number {
  const [r, g, b] = rgb.map(srgbDecode) as Rgb
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrastRatio(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number]
  return (hi + 0.05) / (lo + 0.05)
}

/** 前景叠在背景层上的对比度。`layers[0]` 是前景，其余从上到下是背景。 */
export function contrastOf(layers: string[]): number {
  const parsed = layers.map(parseColor)
  const background = composite(parsed.slice(1))
  const foreground = composite([parsed[0]!, { rgb: background, alpha: 1 }])
  return contrastRatio(foreground, background)
}

if (import.meta.main) {
  const args = process.argv.slice(2)
  if (args.length < 2) {
    console.error('用法：pnpm contrast <前景> <背景> [<更下面的背景> ...]')
    process.exit(1)
  }
  const ratio = contrastOf(args)
  const marks = [['文字 4.5', 4.5], ['大字/图形 3', 3]] as const
  console.log(`${ratio.toFixed(2)}:1  ${marks.map(([name, min]) => `${name} ${ratio >= min ? '✓' : '✗'}`).join('  ')}`)
}
