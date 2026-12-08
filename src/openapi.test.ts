import './testEnv'
import test from 'ava'
import type { ObjectSchema } from 'joi'
import api from './api'
import { authorizedOnly } from './middlewares/authorization'
import { MAX_JSON_BODY_BYTES } from './middlewares/jsonBody'
import { DEFAULT_LIMITS } from './middlewares/rateLimits'
import {
  isSchema,
  Operation,
  queryParameters,
  requestBodySchema,
  requestErrors,
  requestExamples,
  responseExamples,
  schemaErrors,
  spec,
  specOperations,
} from './testOpenApi'

// Routes without login that aren't part of the public API
const INTERNAL_ROUTES = [
  'GET /',
  'GET /docs',
  'GET /openapi.yml',
  'GET /openapi.json',
  'GET /image-proxy',
  'GET /auth0',
  'GET /beta-url',
  'GET /statistics',
]

interface RouteSchemas {
  body?: ObjectSchema<object>
  query?: ObjectSchema<object>
}

function hasSchemas(handle: unknown): handle is { schemas: RouteSchemas } {
  return (typeof handle === 'function' || isSchema(handle)) && 'schemas' in handle
}

function publicRoutes(): Map<string, RouteSchemas> {
  const routes = new Map<string, RouteSchemas>()
  for (const layer of api().stack) {
    const route = layer.route
    if (!route || route.stack.some((routeLayer) => routeLayer.handle === authorizedOnly)) {
      continue
    }
    let schemas: RouteSchemas = {}
    for (const routeLayer of route.stack) {
      const handle: unknown = routeLayer.handle
      if (hasSchemas(handle)) {
        schemas = handle.schemas
      }
    }
    for (const routeLayer of route.stack) {
      const routePath = String(route.path).replace(/:(\w+)/g, '{$1}')
      const name = `${routeLayer.method.toUpperCase()} ${routePath}`
      if (!INTERNAL_ROUTES.includes(name)) {
        routes.set(name, schemas)
      }
    }
  }
  return routes
}

const operations = new Map(specOperations())

test('the public routes are exactly the operations in openapi.yml', (t) => {
  t.deepEqual([...publicRoutes().keys()].sort(), [...operations.keys()].sort())
})

test('every operation documents the rate limit', (t) => {
  t.deepEqual(
    [...operations].filter(([, operation]) => !operation.responses['429']).map(([name]) => name),
    []
  )
})

function joiKeys(schema: ObjectSchema<object> | undefined): [string, boolean][] {
  const keys: unknown = schema?.describe().keys
  if (!isSchema(keys)) {
    return []
  }
  return Object.entries(keys).map(([key, description]): [string, boolean] => [
    key,
    isSchema(description) &&
      isSchema(description.flags) &&
      description.flags.presence === 'required',
  ])
}

function documentedBody(operation: Operation): [string, boolean][] {
  const schema = requestBodySchema(operation)
  if (!schema || !isSchema(schema.properties)) {
    return []
  }
  const required = Array.isArray(schema.required) ? schema.required : []
  return Object.keys(schema.properties).map((key): [string, boolean] => [
    key,
    required.includes(key),
  ])
}

for (const [name, schemas] of publicRoutes()) {
  test(`${name} validates the query and body that openapi.yml documents`, (t) => {
    const operation = operations.get(name)
    if (!operation) {
      return t.fail('not documented')
    }
    t.deepEqual(
      queryParameters(operation).sort(),
      joiKeys(schemas.query)
        .map(([key]) => key)
        .sort(),
      'query parameters'
    )
    t.deepEqual(documentedBody(operation).sort(), joiKeys(schemas.body).sort(), 'body fields')
    t.is(Boolean(operation.requestBody), Boolean(schemas.body), 'whether there is a body')
    if (schemas.body || schemas.query) {
      t.truthy(operation.responses['400'], 'a validated request documents 400')
    }
    if (name.includes('{')) {
      t.truthy(operation.responses['404'], 'a path id documents 404')
    }
  })
}

test('every example matches its schema', (t) => {
  for (const [name, operation] of operations) {
    const body = requestBodySchema(operation)
    for (const example of requestExamples(operation)) {
      t.is(body ? requestErrors(body, example) : 'no schema', '', `${name} request`)
    }
    for (const [status, schema, example] of responseExamples(operation)) {
      t.is(schemaErrors(schema, example), '', `${name} ${status}`)
    }
  }
})

test('the limits in the description are the server limits', (t) => {
  const description = spec.info.description.replace(/\s+/g, ' ')
  t.true(description.includes(`${DEFAULT_LIMITS.reads} reads`))
  t.true(description.includes(`${DEFAULT_LIMITS.validations} deck validations`))
  t.true(description.includes(`${MAX_JSON_BODY_BYTES / 1024} KB`))
})
