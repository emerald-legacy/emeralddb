import { Router } from 'express'
import { asyncHandler } from './utils/asyncHandler'
import * as getAllFormats from './handlers/getAllFormats'
import * as insertOrUpdateFormat from './handlers/insertOrUpdateFormat'
import { handler as deleteFormat } from './handlers/deleteFormat'
import * as getAllCards from './handlers/getAllCards'
import * as getAllPacks from './handlers/getAllPacks'
import * as createPack from './handlers/createPack'
import * as importPack from './handlers/importPack'
import * as exportPack from './handlers/exportPack'
import * as rotatePack from './handlers/rotatePack'
import * as getAllCycles from './handlers/getAllCycles'
import * as createCycle from './handlers/createCycle'
import * as rotateCycle from './handlers/rotateCycle'
import * as getAllTraits from './handlers/getAllTraits'
import * as updateTrait from './handlers/updateTrait'
import * as deleteTrait from './handlers/deleteTrait'
import * as getDeck from './handlers/getDeck'
import * as getAllDecksForUser from './handlers/getAllDecksForUser'
import * as createDeck from './handlers/createDeck'
import * as getAllPublishedDecklists from './handlers/getAllPublishedDecklists'
import * as getDecklist from './handlers/getDecklist'
import * as publishDecklist from './handlers/publishDecklist'
import * as unpublishDecklist from './handlers/unpublishDecklist'
import * as validateDecklist from './handlers/validateDecklist'
import * as createDecklist from './handlers/createDecklist'
import * as getCardDetails from './handlers/getCardDetails'
import { handler as getCardLegality } from './handlers/getCardLegality'
import {
  handler as getFormatLegality,
  schema as formatLegalitySchema,
} from './handlers/getFormatLegality'
import * as updateCard from './handlers/updateCard'
import * as renameCard from './handlers/renameCard'
import * as deleteCard from './handlers/deleteCard'
import * as createCard from './handlers/createCard'
import * as getAllRulings from './handlers/getAllRulings'
import * as updateRuling from './handlers/updateRuling'
import * as createRuling from './handlers/createRuling'
import * as deleteDeck from './handlers/deleteDeck'
import * as deleteDecklist from './handlers/deleteDecklist'
import * as deleteRuling from './handlers/deleteRuling'
import * as getCurrentUser from './handlers/getCurrentUser'
import * as updateUser from './handlers/updateUser'
import { handler as getCollection } from './handlers/getCollection'
import {
  handler as updateCollection,
  schema as updateCollectionSchema,
} from './handlers/updateCollection'
import {
  handler as acknowledgePacks,
  schema as acknowledgePacksSchema,
} from './handlers/acknowledgePacks'
import * as updateCardInPack from './handlers/updateCardInPack'
import * as deleteCardInPack from './handlers/deleteCardInPack'
import * as createDecklistComment from './handlers/createDecklistComment'
import * as updateDecklistComment from './handlers/updateDecklistComment'
import * as deleteDecklistComment from './handlers/deleteDecklistComment'
import * as getAllCommentsForDecklist from './handlers/getAllCommentsForDecklist'
import * as imageProxy from './handlers/imageProxy'
import { handler as getStatistics } from './handlers/getStatistics'
import { docsPage, openApiJson, openApiYaml } from './handlers/apiDocs'
import {
  AUTH0_AUDIENCE,
  authorizedOnly,
  dataAdminOnly,
  rulesAdminOnly,
} from './middlewares/authorization'
import { validate } from './middlewares/validator'
import env, { auth0Settings } from './env'

export default (): Router => {
  const auth0 = auth0Settings()
  const api = Router()
  const w = asyncHandler // shorthand for wrapping handlers

  api.get('/', (_req, res) => res.redirect('/api/docs'))
  api.get('/docs', docsPage)
  api.get('/openapi.yml', openApiYaml)
  api.get('/openapi.json', openApiJson)
  api.get('/image-proxy', imageProxy.handler)
  api.get('/cards', w(getAllCards.handler))
  api.get('/cards/:cardId', w(getCardDetails.handler))
  api.get('/cards/:cardId/legality', w(getCardLegality))
  api.put(
    '/cards/:cardId',
    authorizedOnly,
    w(dataAdminOnly),
    validate(updateCard.schema),
    w(updateCard.handler)
  )
  api.delete(
    '/cards/:cardId',
    authorizedOnly,
    w(dataAdminOnly),
    validate(deleteCard.schema),
    w(deleteCard.handler)
  )
  api.post(
    '/cards/:cardId/rename',
    authorizedOnly,
    w(dataAdminOnly),
    validate(renameCard.schema),
    w(renameCard.handler)
  )
  api.post(
    '/cards',
    authorizedOnly,
    w(dataAdminOnly),
    validate(createCard.schema),
    w(createCard.handler)
  )
  api.put(
    '/cards/:cardId/printings/:packId',
    authorizedOnly,
    w(dataAdminOnly),
    validate(updateCardInPack.schema),
    w(updateCardInPack.handler)
  )
  api.delete(
    '/cards/:cardId/printings/:packId',
    authorizedOnly,
    w(dataAdminOnly),
    w(deleteCardInPack.handler)
  )
  api.get('/packs', w(getAllPacks.handler))
  api.post(
    '/packs/import',
    authorizedOnly,
    w(dataAdminOnly),
    validate(importPack.schema),
    w(importPack.handler)
  )
  api.put(
    '/packs/:id',
    authorizedOnly,
    w(dataAdminOnly),
    validate(createPack.schema),
    w(createPack.handler)
  )
  api.post('/packs/:id/rotate', authorizedOnly, w(dataAdminOnly), w(rotatePack.handler))
  api.get('/packs/export/:id', w(exportPack.handler))
  api.get('/formats', w(getAllFormats.handler))
  api.get('/formats/:formatId/legality', validate(formatLegalitySchema), w(getFormatLegality))
  api.put(
    '/formats/:id',
    authorizedOnly,
    w(dataAdminOnly),
    validate(insertOrUpdateFormat.schema),
    w(insertOrUpdateFormat.handler)
  )
  api.delete('/formats/:id', authorizedOnly, w(dataAdminOnly), w(deleteFormat))
  api.get('/cycles', w(getAllCycles.handler))
  api.put(
    '/cycles/:id',
    authorizedOnly,
    w(dataAdminOnly),
    validate(createCycle.schema),
    w(createCycle.handler)
  )
  api.post('/cycles/:id/rotate', authorizedOnly, w(dataAdminOnly), w(rotateCycle.handler))
  api.get('/traits', w(getAllTraits.handler))
  api.put(
    '/traits/:id',
    authorizedOnly,
    w(dataAdminOnly),
    validate(updateTrait.schema),
    w(updateTrait.handler)
  )
  api.delete('/traits/:id', authorizedOnly, w(dataAdminOnly), w(deleteTrait.handler))
  api.get('/statistics', w(getStatistics))
  api.get('/users/me', authorizedOnly, w(getCurrentUser.handler))
  api.put('/users/me', authorizedOnly, validate(updateUser.schema), w(updateUser.handler))
  api.get('/users/me/collection', authorizedOnly, w(getCollection))
  api.put(
    '/users/me/collection',
    authorizedOnly,
    validate(updateCollectionSchema),
    w(updateCollection)
  )
  api.post(
    '/users/me/collection/acknowledge',
    authorizedOnly,
    validate(acknowledgePacksSchema),
    w(acknowledgePacks)
  )
  api.get('/decks/:deckId', w(getDeck.handler))
  api.get('/users/me/decks', authorizedOnly, w(getAllDecksForUser.handler))
  api.put('/decks/:deckId', authorizedOnly, validate(createDeck.schema), w(createDeck.handler))
  api.delete('/decks/:deckId', authorizedOnly, w(deleteDeck.handler))
  api.get(
    '/decklists',
    validate(getAllPublishedDecklists.schema),
    w(getAllPublishedDecklists.handler)
  )
  api.get('/decklists/:decklistId', w(getDecklist.handler))
  api.post('/decklists/:decklistId/publish', authorizedOnly, w(publishDecklist.handler))
  api.post('/decklists/:decklistId/unpublish', authorizedOnly, w(unpublishDecklist.handler))
  api.post('/decklists/validate', validate(validateDecklist.schema), w(validateDecklist.handler))
  api.delete('/decklists/:decklistId', authorizedOnly, w(deleteDecklist.handler))
  api.put(
    '/decklists/:decklistId',
    authorizedOnly,
    validate(createDecklist.schema),
    w(createDecklist.handler)
  )
  api.get('/rulings', w(getAllRulings.handler))
  api.post(
    '/rulings',
    authorizedOnly,
    w(rulesAdminOnly),
    validate(createRuling.schema),
    w(createRuling.handler)
  )
  api.put(
    '/rulings/:rulingId',
    authorizedOnly,
    w(rulesAdminOnly),
    validate(updateRuling.schema),
    w(updateRuling.handler)
  )
  api.delete('/rulings/:rulingId', authorizedOnly, w(rulesAdminOnly), w(deleteRuling.handler))
  api.get('/decklists/:decklistId/comments', w(getAllCommentsForDecklist.handler))
  api.post(
    '/decklists/:decklistId/comments',
    authorizedOnly,
    validate(createDecklistComment.schema),
    w(createDecklistComment.handler)
  )
  api.put(
    '/comments/:id',
    authorizedOnly,
    validate(updateDecklistComment.schema),
    w(updateDecklistComment.handler)
  )
  api.delete('/comments/:id', authorizedOnly, w(deleteDecklistComment.handler))
  api.get('/auth0', (_req, res) => {
    res.json({
      domain: auth0.domain,
      clientId: auth0.clientId,
      audience: AUTH0_AUDIENCE,
    })
  })
  api.get('/beta-url', (_req, res) => {
    res.json({
      betaUrl: env.betaUrl,
    })
  })
  return api
}
