import { Request } from 'express'
import { ParamsDictionary, Query } from 'express-serve-static-core'
import { ObjectSchema } from 'joi'

interface ValidationProperties {
  readonly body?: ObjectSchema<object>
  readonly query?: ObjectSchema<object>
}

export type ValidatedRequest<
  ReqSchema extends ValidationProperties,
  Params extends ParamsDictionary = ParamsDictionary,
  QuerySchema = ReqSchema['query'] extends ObjectSchema<infer C> ? C : Query,
  BodySchema = ReqSchema['body'] extends ObjectSchema<infer C> ? C : undefined,
> = Request<Params, unknown, BodySchema, QuerySchema>

interface ValidationResponse {
  status(code: number): { send(body: unknown): unknown }
}

// Typed with only what it uses from Express, so tests can pass plain objects
export const validate =
  <Body = undefined, ReqQuery = Query>(schemas: {
    readonly body?: ObjectSchema<Body>
    readonly query?: ObjectSchema<ReqQuery>
  }) =>
  (req: { body: Body; query: ReqQuery }, res: ValidationResponse, next: () => void): void => {
    if (schemas.query) {
      const result = schemas.query.validate(req.query)
      if (result.error) {
        res.status(400).send({ message: result.error.details.map((d) => d.message) })
        return
      }
      // Express 5's req.query is a getter that can't be assigned; an own property shadows it
      Object.defineProperty(req, 'query', {
        value: result.value,
        writable: true,
        configurable: true,
        enumerable: true,
      })
    }

    if (schemas.body) {
      const result = schemas.body.validate(req.body)
      if (result.error) {
        res.status(400).send({ message: result.error.details.map((d) => d.message) })
        return
      }
      req.body = result.value
    }

    next()
  }
