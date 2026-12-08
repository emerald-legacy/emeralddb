import { NextFunction, Request, Response } from 'express'
import http from 'http'
import https from 'https'
import { HttpError } from '../utils/HttpError'

const ALLOWED_DOMAINS = ['lcg-cdn.fantasyflightgames.com', 'images-cdn.fantasyflightgames.com']

// Without an answer for this long the image server is given up on, so a hanging upstream
// doesn't keep the request and its socket open
const UPSTREAM_TIMEOUT_MS = 10_000

export function imageProxy(options: { allowedDomains: string[]; timeoutMs: number }) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const url = typeof req.query.url === 'string' ? req.query.url : undefined
    if (!url) {
      next(new HttpError(400, 'Missing url parameter'))
      return
    }

    let parsed: URL
    try {
      parsed = new URL(url)
    } catch {
      next(new HttpError(400, 'Invalid URL'))
      return
    }

    if (!options.allowedDomains.includes(parsed.hostname)) {
      next(new HttpError(403, 'Domain not allowed'))
      return
    }

    const client = parsed.protocol === 'https:' ? https : http

    const proxyReq = client.get(url, { timeout: options.timeoutMs }, (proxyRes) => {
      if (!proxyRes.statusCode || proxyRes.statusCode >= 400) {
        // Frees the connection; the body isn't needed
        proxyRes.resume()
        next(new HttpError(proxyRes.statusCode || 502, 'Upstream request failed'))
        return
      }

      const contentType = proxyRes.headers['content-type']
      if (contentType) {
        res.set('Content-Type', contentType)
      }
      res.set('Cache-Control', 'public, max-age=86400')
      res.status(proxyRes.statusCode)
      proxyRes.pipe(res)
    })

    proxyReq.on('timeout', () => {
      proxyReq.destroy(new HttpError(504, 'The image server did not answer in time'))
    })

    proxyReq.on('error', (error) => {
      if (res.destroyed) {
        return
      }
      if (res.headersSent) {
        // Mid-image: a status can't be sent anymore, the browser sees the connection end
        res.destroy()
        return
      }
      next(error instanceof HttpError ? error : new HttpError(502, 'Failed to fetch image'))
    })

    // The browser went away: stop downloading for it
    res.on('close', () => {
      if (!res.writableFinished) {
        proxyReq.destroy()
      }
    })
  }
}

export const handler = imageProxy({
  allowedDomains: ALLOWED_DOMAINS,
  timeoutMs: UPSTREAM_TIMEOUT_MS,
})
