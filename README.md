# FiveringsDB - Node Edition (aka EmeraldDB)

## Prerequisites:
To run the application you need:
* Node version 26 or higher (pinned to 26.13.1 via Volta, `.nvmrc` and `.node-version`)
* Yarn 4 (pinned to 4.18.1 via Volta and `packageManager` in `package.json`)
* A local Postgres database, e.g. from `docker compose up -d` (Postgres 18, user `postgres`, password `password`, port 5432; the data stays in a Docker volume until `docker compose down -v`)

## Set Up:

### Install Node and Yarn
With [Volta](https://volta.sh), which picks up the pinned versions in the project:
```volta install node yarn```

Without Volta, use Corepack (Node 25+ doesn't ship it anymore):
```npm install -g corepack && corepack enable```


### Install backend packages
```yarn install```

### Install frontend packages
```cd client```
```yarn install```

### Copy Environment File
Copy '.env.template' from the root of the project and paste it exactly there as '.env'
Adjust the environment variables to use your local Postgres database, and set `BETA_URL` to the beta instance you want to import packs from (with a trailing slash)
If you want to access Admin features (such as importing data) as well as the deckbuilder, you will need an Auth0 instance that you can authenticate with. Insert your Client ID and Auth0 Domain in the .env file 

## Start the application
1. To migrate your database to the latest schema, run ```yarn migrate:latest```
2. In the project root, run ```yarn start:server:dev``` to start the backend on port 8080
3. In the 'client' folder, run ```yarn start``` to start the frontend on port 3000

Or run both with ```yarn start:all:dev```; the frontend starts once the backend listens on port 8080.

## How to Import Data

### All card data from emeralddb.org (local development)
```yarn import:prod```

This copies traits, cycles, packs, cards, their printings, formats and rulings from https://www.emeralddb.org into the database in `DATABASE_URL`, in one transaction. It needs no login and runs only with `NODE_ENV=development`. Existing rows are updated, local rows that don't exist there stay, and users and decks aren't touched. Another instance works too: `yarn import:prod https://url.to.instance/`

### Single packs from beta (Admin page)
Packs are imported from the beta instance configured in `BETA_URL`, one pack at a time.
1. Log into the application once to create your user in the database (requires Auth0 setup)
2. In the 'roles' column of the 'users' table, enter ```data_admin``` for your user and save those changes
3. You should be able to access the Admin page of the application now
4. The pack's cycle has to exist first. If it doesn't, create it on the Admin page under Manage Cycles And Packs, with the same ID as on beta
5. Enter the pack ID under "Import A Pack From BETA". This imports the pack, its cards, their pack entries and the cards' traits. Formats aren't part of the import and are maintained on the Admin page


## Tests
```yarn test:unit``` runs the unit tests, ```yarn test``` also runs the linter and the build.

### API contract tests
The public API is documented in `openapi.yml` and published at `/api/docs`. The contract tests (`src/openapi.contract.ts`) check that the server keeps that promise: they fill a PostgreSQL database with test data, run the real app against it and check every documented response:
* status, JSON body, CORS, rate limit and `Cache-Control` headers
* the response matches its schema, and fields the spec doesn't document fail
* every documented property occurs: with a value, as `null` if it is nullable, missing if it is optional
* request limits at their boundaries (cards per deck, copies, the 100 KB body limit), invalid bodies and the `429` of every operation
* the nullability of the database columns matches the spec

The same run checks `inTransaction` against the database (`src/gateways/storage/private/transaction.contract.ts`): a failed write rolls back the writes before it, also parallel and nested ones, and other connections only see them after the commit.

They truncate every table of their database, so they need a database of their own. The database must be local, its name must contain "contract" or "test", and it must not be the one in `DATABASE_URL`:
```
docker compose exec db createdb -U postgres emeralddb_contract
CONTRACT_TEST_DATABASE_URL=postgres://postgres:password@localhost:5432/emeralddb_contract yarn test:contract
```

CI runs them for pull requests and pushes to `main` and `release`, and the deployment waits for them. If you change a public route or response, change `openapi.yml` and the test data in `src/openapi.contract.ts` too.
