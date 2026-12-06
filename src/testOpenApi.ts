import path from 'path'
import Ajv, { ValidateFunction } from 'ajv'
import addFormats from 'ajv-formats'
import { parse } from 'yaml'
import { readFile } from './utils/FileSystemHelper'

export type Schema = { [key: string]: unknown }

export interface Operation {
  parameters?: Schema[]
  requestBody?: Schema
  responses: Record<string, Schema>
}

interface Spec {
  info: { description: string }
  paths: Record<string, Record<string, Operation>>
  components: { schemas: Record<string, Schema>; responses: Record<string, Schema> }
}

export function isSchema(value: unknown): value is Schema {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isSpec(value: unknown): value is Spec {
  return (
    isSchema(value) && isSchema(value.info) && isSchema(value.paths) && isSchema(value.components)
  )
}

const parsedSpec: unknown = parse(readFile(path.resolve(__dirname, '..', '..', 'openapi.yml')))
if (!isSpec(parsedSpec)) {
  throw new Error('openapi.yml has no info, paths or components')
}
export const spec = parsedSpec

const METHODS = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace']

/** "GET /cards/{cardId}" with its operation, for every operation in openapi.yml */
export function specOperations(): [string, Operation][] {
  return Object.entries(spec.paths).flatMap(([specPath, item]) =>
    Object.entries(item)
      .filter(([key]) => METHODS.includes(key))
      .map(([method, operation]): [string, Operation] => [
        `${method.toUpperCase()} ${specPath}`,
        operation,
      ])
  )
}

export function operationOf(method: string, requestPath: string): [string, Operation] {
  const pathOnly = requestPath.split('?')[0]
  for (const [specPath, item] of Object.entries(spec.paths)) {
    const pattern = new RegExp('^' + specPath.replace(/\{\w+\}/g, '[^/]+') + '$')
    const operation = item[method.toLowerCase()]
    if (pattern.test(pathOnly) && operation) {
      return [`${method.toUpperCase()} ${specPath}`, operation]
    }
  }
  throw new Error(`no operation for ${method} ${requestPath}`)
}

function refName(schema: Schema): string | undefined {
  return typeof schema.$ref === 'string' ? schema.$ref.split('/').pop() : undefined
}

function resolve(schema: Schema): Schema {
  const name = refName(schema)
  if (!name) {
    return schema
  }
  const target = spec.components.schemas[name]
  if (!target) {
    throw new Error(`unknown schema ${String(schema.$ref)}`)
  }
  return resolve(target)
}

function requiredOf(schema: Schema): string[] {
  return Array.isArray(schema.required)
    ? schema.required.filter((field): field is string => typeof field === 'string')
    : []
}

const UNSUPPORTED = ['anyOf', 'not', 'discriminator', 'if', 'patternProperties']
const ALL_OF_PART_KEYS = ['type', 'properties', 'required', 'description', '$ref', 'allOf']

// Resolves $ref and merges allOf. The published response schemas leave out
// `additionalProperties: false`, so that clients accept new fields; `closed` adds it to every
// object, so that undocumented fields in a response fail. Requests are checked as published.
function strict(schema: Schema, closed: boolean): Schema {
  const resolved = resolve(schema)
  const unsupported = UNSUPPORTED.filter((keyword) => keyword in resolved)
  if (unsupported.length > 0) {
    throw new Error(`strict() can't handle ${unsupported.join(', ')}`)
  }
  if (Array.isArray(resolved.allOf)) {
    const parts = resolved.allOf.filter(isSchema).map((part) => {
      const extra = Object.keys(resolve(part)).filter((key) => !ALL_OF_PART_KEYS.includes(key))
      if (extra.length > 0) {
        throw new Error(`strict() can't merge ${extra.join(', ')} in allOf`)
      }
      return strict(part, closed)
    })
    const properties: Schema = {}
    for (const part of parts) {
      for (const [key, value] of Object.entries(isSchema(part.properties) ? part.properties : {})) {
        if (key in properties) {
          throw new Error(`allOf defines ${key} twice`)
        }
        properties[key] = value
      }
    }
    return {
      type: 'object',
      properties,
      required: parts.flatMap(requiredOf),
      ...(closed ? { additionalProperties: false } : {}),
      ...(resolved.nullable === true ? { nullable: true } : {}),
    }
  }
  const result: Schema = { ...resolved }
  if (isSchema(resolved.properties)) {
    result.properties = Object.fromEntries(
      Object.entries(resolved.properties).map(([key, value]) => [
        key,
        isSchema(value) ? strict(value, closed) : value,
      ])
    )
    if (closed) {
      result.additionalProperties ??= false
    }
  }
  if (isSchema(resolved.items)) {
    result.items = strict(resolved.items, closed)
  }
  if (isSchema(resolved.additionalProperties)) {
    result.additionalProperties = strict(resolved.additionalProperties, closed)
  }
  if (Array.isArray(resolved.oneOf)) {
    result.oneOf = resolved.oneOf.filter(isSchema).map((branch) => strict(branch, closed))
  }
  return result
}

function jsonContent(holder: Schema | undefined): Schema | undefined {
  const name = holder ? refName(holder) : undefined
  const target = name ? spec.components.responses[name] : holder
  const content = target?.content
  const json = isSchema(content) ? content['application/json'] : undefined
  return isSchema(json) ? json : undefined
}

export function responseSchema(operation: Operation, status: number | string): Schema {
  const json = jsonContent(operation.responses[String(status)])
  if (!json || !isSchema(json.schema)) {
    throw new Error(`status ${status} has no JSON schema`)
  }
  return json.schema
}

export function requestBodySchema(operation: Operation): Schema | undefined {
  const json = jsonContent(operation.requestBody)
  return json && isSchema(json.schema) ? resolve(json.schema) : undefined
}

function examplesOf(json: Schema | undefined): unknown[] {
  if (!json) {
    return []
  }
  const examples = isSchema(json.examples) ? Object.values(json.examples) : []
  return [
    ...(json.example === undefined ? [] : [json.example]),
    ...examples.filter(isSchema).map((example) => example.value),
  ]
}

export function requestExamples(operation: Operation): unknown[] {
  return examplesOf(jsonContent(operation.requestBody))
}

/** Every response example with the schema it has to match */
export function responseExamples(operation: Operation): [string, Schema, unknown][] {
  return Object.entries(operation.responses).flatMap(([status, response]) => {
    const json = jsonContent(response)
    if (!json || !isSchema(json.schema)) {
      return []
    }
    const schema = json.schema
    return examplesOf(json).map((example): [string, Schema, unknown] => [status, schema, example])
  })
}

/** The properties of a component schema and whether each is nullable */
export function documentedNullability(schemaName: string): [string, boolean][] {
  const schema = spec.components.schemas[schemaName]
  if (!schema || !isSchema(schema.properties)) {
    throw new Error(`no object schema ${schemaName}`)
  }
  return Object.entries(schema.properties).map(([property, value]): [string, boolean] => [
    property,
    isSchema(value) && resolve(value).nullable === true,
  ])
}

export function queryParameters(operation: Operation): string[] {
  return (operation.parameters ?? [])
    .filter((parameter) => parameter.in === 'query')
    .map((parameter) => String(parameter.name))
}

const ajv = new Ajv({ strict: true, allErrors: true })
ajv.addVocabulary(['example'])
addFormats(ajv)
const validators = new Map<string, Map<Schema, ValidateFunction>>([
  ['closed', new Map()],
  ['published', new Map()],
])

function errorsOf(schema: Schema, value: unknown, closed: boolean): string {
  const cache = validators.get(closed ? 'closed' : 'published')
  let validate = cache?.get(schema)
  if (!validate) {
    validate = ajv.compile(strict(schema, closed))
    cache?.set(schema, validate)
  }
  return validate(value) ? '' : ajv.errorsText(validate.errors)
}

/** The errors of a response body, empty if it matches; undocumented fields are errors */
export function schemaErrors(schema: Schema, value: unknown): string {
  return errorsOf(schema, value, true)
}

/** The errors of a request body under the published schema, empty if it matches */
export function requestErrors(schema: Schema, value: unknown): string {
  return errorsOf(schema, value, false)
}

interface PropertyUse {
  required: boolean
  nullable: boolean
  type: unknown
  enum: unknown[] | undefined
  values: Set<unknown>
  present: boolean
  nonEmpty: boolean
  null: boolean
  absent: boolean
}

/**
 * Which documented properties the tested responses had, so the tests can tell whether the
 * cases cover the schemas. Every reachable property must occur: booleans as true and false,
 * enums with every value, arrays and maps not empty, nullable ones as null, optional ones
 * missing. Every oneOf branch must occur. A property that is never missing belongs in
 * `required`.
 */
export class PropertyCoverage {
  private uses = new Map<string, PropertyUse>()
  private branches = new Map<string, { count: number; used: Set<number> }>()
  private declared = new Set<string>()

  /** Registers everything reachable from the schema, so that what never occurs shows up */
  declare(schema: Schema, name: string): void {
    const target = refName(schema)
    if (target) {
      if (this.declared.has(target)) {
        return
      }
      this.declared.add(target)
      this.declare(resolve(schema), target)
      return
    }
    if (Array.isArray(schema.allOf)) {
      for (const part of schema.allOf.filter(isSchema)) {
        this.declare(part, name)
      }
      return
    }
    if (Array.isArray(schema.oneOf)) {
      if (!this.branches.has(name)) {
        this.branches.set(name, { count: schema.oneOf.length, used: new Set() })
      }
      return
    }
    if (isSchema(schema.properties)) {
      for (const [property, propertySchema] of Object.entries(schema.properties)) {
        if (!isSchema(propertySchema)) {
          continue
        }
        this.use(schema, property, propertySchema, name)
        this.declare(propertySchema, `${name}.${property}`)
      }
    }
    if (isSchema(schema.items)) {
      this.declare(schema.items, `${name}[]`)
    }
    if (isSchema(schema.additionalProperties)) {
      this.declare(schema.additionalProperties, `${name}{}`)
    }
  }

  private use(parent: Schema, property: string, schema: Schema, name: string): PropertyUse {
    const key = `${name}.${property}`
    const existing = this.uses.get(key)
    if (existing) {
      return existing
    }
    const resolved = resolve(schema)
    const created: PropertyUse = {
      required: requiredOf(parent).includes(property),
      nullable: resolved.nullable === true,
      type: resolved.type,
      enum: Array.isArray(resolved.enum) ? resolved.enum : undefined,
      values: new Set(),
      present: false,
      nonEmpty: false,
      null: false,
      absent: false,
    }
    this.uses.set(key, created)
    return created
  }

  record(schema: Schema, data: unknown, name: string): void {
    const target = refName(schema)
    if (target) {
      this.record(resolve(schema), data, target)
      return
    }
    if (Array.isArray(schema.allOf)) {
      for (const part of schema.allOf.filter(isSchema)) {
        this.record(part, data, name)
      }
      return
    }
    if (data === null) {
      return
    }
    if (Array.isArray(schema.oneOf)) {
      const index = schema.oneOf.findIndex(
        (branch) => isSchema(branch) && schemaErrors(branch, data) === ''
      )
      const branches = this.branches.get(name) ?? { count: schema.oneOf.length, used: new Set() }
      branches.used.add(index)
      this.branches.set(name, branches)
      return
    }
    if (isSchema(schema.properties) && isSchema(data)) {
      for (const [property, propertySchema] of Object.entries(schema.properties)) {
        if (!isSchema(propertySchema)) {
          continue
        }
        const use = this.use(schema, property, propertySchema, name)
        const value = data[property]
        if (!(property in data)) {
          use.absent = true
        } else if (value === null) {
          use.null = true
        } else {
          use.present = true
          if (typeof value !== 'object') {
            use.values.add(value)
          }
          const isEmpty = Array.isArray(value)
            ? value.length === 0
            : isSchema(value) && Object.keys(value).length === 0
          if (!isEmpty) {
            use.nonEmpty = true
          }
          this.record(propertySchema, value, `${name}.${property}`)
        }
      }
    }
    if (isSchema(schema.items) && Array.isArray(data)) {
      for (const item of data) {
        this.record(schema.items, item, `${name}[]`)
      }
    }
    if (isSchema(schema.additionalProperties) && isSchema(data)) {
      for (const value of Object.values(data)) {
        this.record(schema.additionalProperties, value, `${name}{}`)
      }
    }
  }

  gaps(): string[] {
    const gaps: string[] = []
    for (const [key, use] of this.uses) {
      if (!use.present) {
        gaps.push(`${key} never has a value`)
      } else if (!use.nonEmpty) {
        gaps.push(`${key} is never a non-empty list or object`)
      }
      if (use.type === 'boolean' && !use.enum && use.values.size < 2) {
        gaps.push(`${key} is never ${use.values.has(true) ? 'false' : 'true'}`)
      }
      for (const value of use.enum ?? []) {
        if (!use.values.has(value)) {
          gaps.push(`${key} is never ${String(value)}`)
        }
      }
      if (use.nullable && !use.null) {
        gaps.push(`${key} is nullable but never null`)
      }
      if (!use.required && !use.absent) {
        gaps.push(`${key} is always present: mark it required`)
      }
    }
    for (const [name, branches] of this.branches) {
      for (let index = 0; index < branches.count; index++) {
        if (!branches.used.has(index)) {
          gaps.push(`${name} never matches oneOf branch ${index + 1}`)
        }
      }
    }
    return gaps.sort()
  }
}
