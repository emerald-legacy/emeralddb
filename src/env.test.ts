import './testEnv'
import test from 'ava'
import { databaseUrl } from './env'

test.serial('databaseUrl names the missing variable', (t) => {
  const configured = process.env.DATABASE_URL
  delete process.env.DATABASE_URL
  try {
    t.throws(() => databaseUrl(), { message: 'The DATABASE_URL env variable is missing' })
  } finally {
    if (configured !== undefined) {
      process.env.DATABASE_URL = configured
    }
  }
})

test.serial('databaseUrl returns the configured URL', (t) => {
  const configured = process.env.DATABASE_URL
  process.env.DATABASE_URL = 'postgres://user:password@localhost:5432/emeralddb'
  try {
    t.is(databaseUrl(), 'postgres://user:password@localhost:5432/emeralddb')
  } finally {
    if (configured === undefined) {
      delete process.env.DATABASE_URL
    } else {
      process.env.DATABASE_URL = configured
    }
  }
})
