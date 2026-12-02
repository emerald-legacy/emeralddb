// Import first in contract tests: env.ts and the database connection read these at load time
import './testEnv'
import dotenv from 'dotenv'

// The contract tests truncate every data table, so only a database meant for them qualifies
const contractDatabase = process.env.CONTRACT_TEST_DATABASE_URL
if (!contractDatabase) {
  throw new Error('Set CONTRACT_TEST_DATABASE_URL to a database the tests may overwrite')
}
dotenv.config()
const { hostname, pathname } = new URL(contractDatabase)
if (contractDatabase === process.env.DATABASE_URL) {
  throw new Error('CONTRACT_TEST_DATABASE_URL must not be the DATABASE_URL of the app')
}
if (!['localhost', '127.0.0.1'].includes(hostname) || !/contract|test/.test(pathname)) {
  throw new Error(
    'The contract test database must be local and have "contract" or "test" in its name'
  )
}
process.env.DATABASE_URL = contractDatabase
process.env.NODE_ENV = 'development'
