/** 截图对比（FR-9）：两张 PNG 补齐到同样大小后逐像素比较。 */
import type { Buffer } from 'node:buffer'
import pixelmatch from 'pixelmatch'
import { PNG } from 'pngjs'

/** pixelmatch 的单像素容差：0 最严，1 最松。0.1 能吃掉抗锯齿的细微差别。 */
export const PIXEL_THRESHOLD = 0.1

export interface CompareResult {
  width: number
  height: number
  diffPixels: number
  /**
   * 差异像素占“内容区”的比例，0 到 1。内容区是两张图里所有非底色像素的外接矩形：
   * 演示通常只占画面一小块，按整张图算的话，完全不同的两个组件也只差 1% 左右，阈值就没有意义了。
   */
  diffRatio: number
  /** 内容区 [x, y, 宽, 高]；两张图都是纯底色时是整张图。 */
  contentBox: [number, number, number, number]
  sizeMismatch: boolean
  diffPng: Buffer
}

/** 把图放到 width × height 的画布左上角，多出来的地方填品红，保证尺寸不同会算成差异。 */
function pad(image: PNG, width: number, height: number): PNG {
  if (image.width === width && image.height === height)
    return image
  const out = new PNG({ width, height })
  for (let i = 0; i < out.data.length; i += 4) {
    out.data[i] = 255
    out.data[i + 1] = 0
    out.data[i + 2] = 255
    out.data[i + 3] = 255
  }
  PNG.bitblt(image, out, 0, 0, image.width, image.height, 0, 0)
  return out
}

/** 和左上角像素（底色）差得明显的像素算内容。 */
const CONTENT_TOLERANCE = 12

function contentBox(images: PNG[], width: number, height: number): [number, number, number, number] {
  let minX = width
  let minY = height
  let maxX = -1
  let maxY = -1
  for (const image of images) {
    const [r, g, b] = [image.data[0]!, image.data[1]!, image.data[2]!]
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4
        const delta = Math.max(Math.abs(image.data[i]! - r), Math.abs(image.data[i + 1]! - g), Math.abs(image.data[i + 2]! - b))
        if (delta > CONTENT_TOLERANCE) {
          if (x < minX)
            minX = x
          if (x > maxX)
            maxX = x
          if (y < minY)
            minY = y
          if (y > maxY)
            maxY = y
        }
      }
    }
  }
  return maxX < 0 ? [0, 0, width, height] : [minX, minY, maxX - minX + 1, maxY - minY + 1]
}

export function compareImages(a: Buffer, b: Buffer): CompareResult {
  const left = PNG.sync.read(a)
  const right = PNG.sync.read(b)
  const width = Math.max(left.width, right.width)
  const height = Math.max(left.height, right.height)
  const diff = new PNG({ width, height })
  const paddedLeft = pad(left, width, height)
  const paddedRight = pad(right, width, height)
  const diffPixels = pixelmatch(paddedLeft.data, paddedRight.data, diff.data, width, height, { threshold: PIXEL_THRESHOLD })
  const box = contentBox([paddedLeft, paddedRight], width, height)
  return {
    width,
    height,
    diffPixels,
    diffRatio: diffPixels / (box[2] * box[3]),
    contentBox: box,
    sizeMismatch: left.width !== right.width || left.height !== right.height,
    diffPng: PNG.sync.write(diff),
  }
}

/** 左上游、右我们、最右差异图，拼成一张方便看。 */
export function sideBySide(images: Buffer[], gap = 8): Buffer {
  const pngs = images.map(image => PNG.sync.read(image))
  const width = pngs.reduce((sum, png) => sum + png.width, 0) + gap * (pngs.length - 1)
  const height = Math.max(...pngs.map(png => png.height))
  const out = new PNG({ width, height })
  out.data.fill(128)
  let x = 0
  for (const png of pngs) {
    PNG.bitblt(png, out, 0, 0, png.width, png.height, x, 0)
    x += png.width + gap
  }
  return PNG.sync.write(out)
}
