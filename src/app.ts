import express, { Express, Request, Response } from 'express'
import helmet from 'helmet'
import compression from 'compression'
import { Server } from 'http'
import path from 'path'

import env from './env'
import api from './api'
import { cacheControl } from './middlewares/cacheControl'
import { clearValidationDataAfterWrites } from './middlewares/clearValidationData'
import { apiNotFound } from './middlewares/apiNotFound'
import { errorHandler } from './middlewares/errorHandler'
import { jsonBody } from './middlewares/jsonBody'
import { publicCors } from './middlewares/publicCors'
import { Limits, rateLimits } from './middlewares/rateLimits'
import { Service } from './typings/Service'

export function createApp(limits?: Limits): Express {
  const app = express()
  // Heroku's router is the one proxy in front of the app: req.ip is the client's address
  app.set('trust proxy', 1)

  app.use(helmet({ contentSecurityPolicy: false }))
  // Enable gzip/brotli compression for all responses
  // This reduces response sizes by 70-80% for JSON/HTML
  app.use(compression())
  // Before the rate limits and body parsers, so that a 429 or a body error is readable by
  // other sites and never cached, and a limited request isn't parsed
  app.use(publicCors)
  app.use('/api', cacheControl)
  app.use('/api', rateLimits(limits))
  app.use(jsonBody)

  app.use('/api', clearValidationDataAfterWrites)

  app.use('/api', api())
  app.use('/api', apiNotFound)
  app.use('/api', errorHandler)
  app.use(express.static(path.resolve(__dirname, 'public')))
  app.get('/*path', function (req: Request, res: Response) {
    res.sendFile(path.resolve(__dirname, 'public', 'index.html'))
  })
  return app
}

export default async (): Promise<Service> => {
  console.log('SERVER: initializing')
  const app = createApp()

  async function asyncCloseServer(server: Server) {
    return new Promise<void>((resolve, reject) => {
      server.close((err) => {
        if (err) {
          return reject(err)
        }
        resolve()
      })
    })
  }

  let server: Server | undefined
  return {
    async run() {
      server = app.listen(env.serverPort, () => {
        console.log(`SERVER: ready. Listening at http://localhost:${env.serverPort}`)
      })
    },
    async shutdown() {
      console.log('SERVER: shutdown start')
      if (server) {
        await asyncCloseServer(server)
        console.log('SERVER: shutdown done')
      }
    },
  }
}
