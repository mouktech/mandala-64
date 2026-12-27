import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DIST_DIR = path.join(__dirname, 'dist')
const PORT = Number(process.env.PORT || 8080)

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
}

function sendFile(res, filePath, isHashedAsset) {
  const ext = path.extname(filePath).toLowerCase()
  const contentType = MIME_TYPES[ext] || 'application/octet-stream'
  const cacheControl = isHashedAsset
    ? 'public, max-age=31536000, immutable'
    : 'public, max-age=0, must-revalidate'
  res.writeHead(200, {
    'Content-Type': contentType,
    'Cache-Control': cacheControl,
    'X-Content-Type-Options': 'nosniff',
  })
  fs.createReadStream(filePath).pipe(res)
}

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0]
  if (urlPath === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' })
    res.end('ok')
    return
  }

  let decoded
  try {
    decoded = decodeURIComponent(urlPath)
  } catch {
    res.writeHead(400)
    res.end('Bad Request')
    return
  }

  const safePath = path.normalize(decoded).replace(/^(\.\.[/\\])+/, '')
  const candidate = path.join(DIST_DIR, safePath)
  const resolved = path.resolve(candidate)

  if (!resolved.startsWith(DIST_DIR)) {
    res.writeHead(403)
    res.end('Forbidden')
    return
  }

  fs.stat(resolved, (err, stat) => {
    if (!err && stat.isFile()) {
      const isHashed = safePath.startsWith(`${path.sep}assets${path.sep}`) || safePath.startsWith('/assets/')
      sendFile(res, resolved, isHashed)
      return
    }
    const indexPath = path.join(DIST_DIR, 'index.html')
    sendFile(res, indexPath, false)
  })
})

server.listen(PORT, '0.0.0.0', () => {
  process.stdout.write(`Mandala 64 listening on http://0.0.0.0:${PORT}\n`)
})
