import path from 'path'
import type { NextFunction, Request, Response } from 'express'
import { HttpError } from '../utils/HttpError'

// Written by `yarn build:docs` next to the compiled server
const DOCS_DIR = path.resolve(__dirname, '..', 'api-docs')

// Redoc is inlined in the page; this keeps it from loading anything from elsewhere (its
// footer logo comes from Redocly's CDN otherwise)
const DOCS_PAGE_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self' data:",
  "worker-src 'self' blob:",
].join('; ')

function sendDocsFile(file: string, res: Response, next: NextFunction): void {
  res.sendFile(path.join(DOCS_DIR, file), (error) => {
    if (error) {
      next(new HttpError(404, 'The API documentation is not built, run yarn build:docs'))
    }
  })
}

export function docsPage(_req: Request, res: Response, next: NextFunction): void {
  res.set('Content-Security-Policy', DOCS_PAGE_POLICY)
  sendDocsFile('index.html', res, next)
}

export function openApiYaml(_req: Request, res: Response, next: NextFunction): void {
  res.type('application/yaml')
  sendDocsFile('openapi.yml', res, next)
}

export function openApiJson(_req: Request, res: Response, next: NextFunction): void {
  sendDocsFile('openapi.json', res, next)
}
