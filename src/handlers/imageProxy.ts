import { NextFunction, Request, Response } from 'express'
import http from 'http'
import https from 'https'
import { HttpError } from '../utils/HttpError'

const ALLOWED_DOMAINS = ['lcg-cdn.fantasyflightgames.com', 'images-cdn.fantasyflightgames.com']

export function handler(req: Request, res: Response, next: NextFunction): void {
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

  if (!ALLOWED_DOMAINS.includes(parsed.hostname)) {
    next(new HttpError(403, 'Domain not allowed'))
    return
  }

  const client = parsed.protocol === 'https:' ? https : http

  const proxyReq = client.get(url, (proxyRes) => {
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

  proxyReq.on('error', () => {
    next(new HttpError(502, 'Failed to fetch image'))
  })
}
