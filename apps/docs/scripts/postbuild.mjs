// vite-ssg 构建之后：GitHub Pages 找的是根目录的 404.html，而预渲染输出的是 404/index.html。
import { existsSync, renameSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'
import process from 'node:process'

const dist = resolve(import.meta.dirname, '../dist')
const nested = resolve(dist, '404/index.html')
if (!existsSync(nested)) {
  console.error('没有找到 dist/404/index.html，预渲染的路由里是不是少了 /404？')
  process.exit(1)
}
renameSync(nested, resolve(dist, '404.html'))
rmSync(resolve(dist, '404'), { recursive: true })
