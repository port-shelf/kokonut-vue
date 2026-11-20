/** 把文档站构建结果按 GitHub Pages 的样子在本地提供出来：/kokonut-vue/... → apps/docs/dist/...。 */
import type { AddressInfo } from 'node:net'
import { createReadStream, existsSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, normalize, resolve } from 'node:path'

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
}

export interface StaticServer {
  origin: string
  close: () => Promise<void>
}

export function serveDist(dist: string, base: string): Promise<StaticServer> {
  const root = resolve(dist)
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost')
    if (!url.pathname.startsWith(base)) {
      res.writeHead(404).end()
      return
    }
    const relative = normalize(decodeURIComponent(url.pathname.slice(base.length)))
    let file = join(root, relative)
    if (!file.startsWith(root)) {
      res.writeHead(403).end()
      return
    }
    if (existsSync(file) && statSync(file).isDirectory())
      file = join(file, 'index.html')
    else if (!existsSync(file) && existsSync(`${file}/index.html`))
      file = `${file}/index.html`
    if (!existsSync(file)) {
      res.writeHead(404, { 'content-type': TYPES['.html']! })
      createReadStream(join(root, '404.html')).pipe(res)
      return
    }
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' })
    createReadStream(file).pipe(res)
  })
  return new Promise((resolvePromise) => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as AddressInfo
      resolvePromise({
        origin: `http://127.0.0.1:${port}`,
        close: () => new Promise(done => server.close(() => done())),
      })
    })
  })
}
