import url from 'url'
import knex from 'knex'
import pgTypes from 'pg-types'
import parseDate from 'postgres-date'

import env, { databaseUrl } from '../../../env'

const connectionUrl =
  env.nodeEnv === 'test' ? 'postgres://user:password@host:1337/dbname' : databaseUrl()
const { username: user, password, hostname: host, port, pathname } = new url.URL(connectionUrl)
const database = pathname.slice(1)

const DATE_TYPES: number[] = [
  pgTypes.builtins.DATE,
  pgTypes.builtins.TIMESTAMP,
  pgTypes.builtins.TIMESTAMPTZ,
]

// The ISO strings that JSON makes of pg's Dates, so rows have the types of the API
function toIsoString(value: string): string {
  const date = parseDate(value)
  return date instanceof Date ? date.toISOString() : value
}

function getTypeParser(oid: number, format: string): unknown {
  if (DATE_TYPES.includes(oid)) {
    return toIsoString
  }
  return format === 'binary'
    ? pgTypes.getTypeParser(oid, 'binary')
    : pgTypes.getTypeParser(oid, 'text')
}

export const pg = knex({
  client: 'pg',
  connection: {
    user,
    password,
    host,
    port: parseInt(port, 10),
    database,
    ssl: env.nodeEnv === 'development' ? false : { rejectUnauthorized: false },
    types: { getTypeParser },
  },
  migrations: {
    tableName: 'knex_migrations',
  },
})
