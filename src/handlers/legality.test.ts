import '../testEnv'
import test from 'ava'
import express from 'express'
import type { Card, Format } from '@5rdb/api'
import { asyncHandler } from '../utils/asyncHandler'
import { errorHandler } from '../middlewares/errorHandler'
import { validate } from '../middlewares/validator'
import { EMERALD_RULES, makeCard, makeFormat, OBSIDIAN_RULES, sendRequest } from '../testUtils'
import { stubCardData } from '../stubCardData'
import { handler as getCardLegality } from './getCardLegality'
import { handler as getFormatLegality, schema as formatLegalitySchema } from './getFormatLegality'

const formats: Format[] = [
  makeFormat({ id: 'emerald', name: 'Emerald Legacy', position: 1, ...EMERALD_RULES }),
  makeFormat({ id: 'obsidian', name: 'Obsidian Heresy', position: 2, ...OBSIDIAN_RULES }),
]
const cards: Card[] = [
  makeCard({ id: 'crab-card', allowed_clans: ['crab'] }),
  makeCard({ id: 'water-card', allowed_clans: ['crab'], role_restrictions: ['water'] }),
  makeCard({ id: 'banned-card', allowed_clans: ['crab'], banned_in: ['emerald'] }),
  makeCard({ id: 'water-role', type: 'role', side: 'role', traits: ['water'] }),
]

function get(path: string) {
  stubCardData(cards, formats)
  const app = express()
  app.get(
    '/formats/:formatId/legality',
    validate(formatLegalitySchema),
    asyncHandler(getFormatLegality)
  )
  app.get('/cards/:cardId/legality', asyncHandler(getCardLegality))
  app.use(errorHandler)
  return sendRequest(app, 'GET', path)
}

test.serial('the legality of every card in a format', async (t) => {
  const response = await get('/formats/emerald/legality')
  t.is(response.status, 200)
  t.like(response.body, {
    format: 'emerald',
    cards: {
      'crab-card': { legal: true, copies: 3 },
      'water-card': { legal: true },
      'banned-card': { legal: false, reason: 'banned' },
    },
  })
})

test.serial('for a deck, its clan and role count', async (t) => {
  const withRole = await get('/formats/emerald/legality?clan=lion&role=water-role')
  t.like(withRole.body, {
    cards: { 'crab-card': { reason: 'clan' }, 'water-card': { reason: 'clan' } },
  })
  const withoutRole = await get('/formats/emerald/legality?clan=crab')
  t.like(withoutRole.body, {
    cards: { 'crab-card': { legal: true }, 'water-card': { legal: false, reason: 'role' } },
  })
  const crabWater = await get('/formats/emerald/legality?clan=crab&role=water-role')
  t.like(crabWater.body, { cards: { 'water-card': { legal: true } } })
})

test.serial('an unknown format is a 404, a role that is no role a 400', async (t) => {
  t.like(await get('/formats/nope/legality'), {
    status: 404,
    body: { message: "Format nope doesn't exist." },
  })
  t.like(await get('/formats/emerald/legality?role=crab-card'), {
    status: 400,
    body: { message: 'crab-card is not a role.' },
  })
})

test.serial("a card's legality in every format", async (t) => {
  const response = await get('/cards/banned-card/legality')
  t.is(response.status, 200)
  t.like(response.body, {
    card: 'banned-card',
    formats: {
      emerald: { legal: false, reason: 'banned' },
      obsidian: { legal: true, copies: 2 },
    },
  })
  t.like(await get('/cards/nope/legality'), { status: 404 })
})
