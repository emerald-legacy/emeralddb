import '../../testEnv'
import test from 'ava'
import { makeCard } from '../../testUtils'
import { validateCardInput } from './validateCardInput'
import traitStore = require('../../gateways/storage/private/trait')

traitStore.getAllTraits = async () => []

const ROLE_ONLY = "The field 'role_influence' can only be set on role cards"

function role(overrides: Parameters<typeof makeCard>[0] = {}) {
  return makeCard({
    id: 'support-of-the-crab',
    faction: 'neutral',
    side: 'role',
    type: 'role',
    allowed_clans: ['crab'],
    ...overrides,
  })
}

test('a role may add influence', async (t) => {
  t.false((await validateCardInput(role({ role_influence: 8 }))).includes(ROLE_ONLY))
})

test('other cards may not have a role influence', async (t) => {
  const province = role({ side: 'province', type: 'province', role_influence: 8 })
  t.true((await validateCardInput(province)).includes(ROLE_ONLY))
  t.false((await validateCardInput({ ...province, role_influence: null })).includes(ROLE_ONLY))
})

test('any card may modify the influence per copy', async (t) => {
  const province = role({ side: 'province', type: 'province', influence_modifier: 4 })
  t.false((await validateCardInput(province)).includes(ROLE_ONLY))
})
