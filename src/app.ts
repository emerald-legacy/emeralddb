import express, { Request, Response } from 'express'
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
import { rateLimits } from './middlewares/rateLimits'
import { Service } from './typings/Service'

export default async (): Promise<Service> => {
  console.log('SERVER: initializing')
  const app = express()
  // Heroku's router is the one proxy in front of the app: req.ip is the client's address
  app.set('trust proxy', 1)

  app.use(helmet({ contentSecurityPolicy: false }))
  // Enable gzip/brotli compression for all responses
  // This reduces response sizes by 70-80% for JSON/HTML
  app.use(compression())
  app.use(jsonBody)
  app.use(express.urlencoded({ extended: true }))

  app.use(publicCors)
  // After CORS, so that other sites can read a 429
  app.use('/api', rateLimits())

  // Add Cache-Control headers for API GET requests
  app.use('/api', cacheControl)
  app.use('/api', clearValidationDataAfterWrites)

  app.use('/api', api())
  app.use('/api', apiNotFound)
  app.use('/api', errorHandler)
  app.use(express.static(path.resolve(__dirname, 'public')))
  app.get('/*path', function (req: Request, res: Response) {
    res.sendFile(path.resolve(__dirname, 'public', 'index.html'))
  })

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
