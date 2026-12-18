import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const MAX_BYTES = 15_000_000
const BLOCKED_HOSTS = new Set(['169.254.169.254', 'metadata.google.internal'])

function targetFrom(req: IncomingMessage): string | null {
  const raw = req.url ?? ''
  const qIndex = raw.indexOf('?')
  if (qIndex === -1) return null
  return new URLSearchParams(raw.slice(qIndex + 1)).get('url')
}

async function proxyFhir(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const target = targetFrom(req)
  if (!target) {
    res.statusCode = 400
    res.setHeader('content-type', 'application/json')
    res.end(JSON.stringify({ error: 'Missing url query parameter.' }))
    return
  }

  let parsed: URL
  try {
    parsed = new URL(target)
  } catch {
    res.statusCode = 400
    res.setHeader('content-type', 'application/json')
    res.end(JSON.stringify({ error: 'That URL could not be parsed.' }))
    return
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    res.statusCode = 400
    res.setHeader('content-type', 'application/json')
    res.end(JSON.stringify({ error: 'Only http and https FHIR servers are allowed.' }))
    return
  }

  if (BLOCKED_HOSTS.has(parsed.hostname)) {
    res.statusCode = 400
    res.setHeader('content-type', 'application/json')
    res.end(JSON.stringify({ error: 'That host is blocked.' }))
    return
  }

  const upstream = await fetch(parsed, {
    headers: { Accept: 'application/fhir+json, application/json;q=0.9' },
    redirect: 'follow',
    signal: AbortSignal.timeout(45_000),
  })

  const buffer = Buffer.from(await upstream.arrayBuffer())
  if (buffer.length > MAX_BYTES) {
    res.statusCode = 502
    res.setHeader('content-type', 'application/json')
    res.end(JSON.stringify({ error: 'The FHIR response was larger than 15 MB.' }))
    return
  }

  res.statusCode = upstream.status
  const contentType = upstream.headers.get('content-type')
  res.setHeader('content-type', contentType || 'application/json')
  res.end(buffer)
}

function fhirProxy(): Plugin {
  const attach = (middlewares: { use: (fn: (req: IncomingMessage, res: ServerResponse, next: (err?: unknown) => void) => void) => void }) => {
    middlewares.use((req, res, next) => {
      if (!req.url?.startsWith('/api/fhir')) {
        next()
        return
      }
      void proxyFhir(req, res).catch((err: unknown) => {
        const message = err instanceof Error ? err.message : 'Proxy request failed.'
        if (res.writableEnded) return
        res.statusCode = 502
        res.setHeader('content-type', 'application/json')
        res.end(JSON.stringify({ error: message }))
      })
    })
  }

  return {
    name: 'fhir-proxy',
    configureServer(server) {
      attach(server.middlewares)
    },
    configurePreviewServer(server) {
      attach(server.middlewares)
    },
  }
}

export default defineConfig({
  base: '/queryfhir/',
  plugins: [react(), fhirProxy()],
  server: {
    port: 5173,
  },
})
