import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname } from 'node:path'
import { handleApi, sendError } from './api.mjs'
import { readData } from './storage.mjs'

const dist = new URL('../dist/', import.meta.url)
const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.webp': 'image/webp',
}

async function servePage(request, response, pathname) {
  const file = pathname === '/' ? 'index.html' : pathname.slice(1)
  if (file !== 'index.html' && !/^assets\/[\w.-]+$/.test(file)) {
    response.writeHead(404).end()
    return
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end()
    return
  }

  try {
    const contents = await readFile(new URL(file, dist))
    response.writeHead(200, {
      'Content-Type': contentTypes[extname(file)] || 'application/octet-stream',
    })
    response.end(request.method === 'HEAD' ? undefined : contents)
  } catch (error) {
    response.writeHead(error.code === 'ENOENT' ? 404 : 500).end()
  }
}

await readData().catch((error) => console.error('Файл данных недоступен:', error.message))

let apiQueue = Promise.resolve()
const server = createServer((request, response) => {
  let pathname
  try {
    pathname = new URL(request.url, 'http://localhost').pathname
  } catch {
    response.writeHead(400).end()
    return
  }
  if (pathname === '/api' || pathname.startsWith('/api/')) {
    apiQueue = apiQueue
      .then(() => handleApi(request, response, pathname))
      .catch((error) => {
        console.error('Ошибка API:', error.message)
        if (!response.destroyed && !response.headersSent) {
          sendError(response, 500, 'STORAGE_ERROR', 'Не удалось прочитать или сохранить данные.')
        }
      })
    return
  }

  void servePage(request, response, pathname)
})

const host = process.env.HOST || '127.0.0.1'
const port = Number(process.env.PORT || 3000)
server.listen(port, host, () => {
  console.log(`Игротека доступна по адресу http://${host}:${server.address().port}`)
})
