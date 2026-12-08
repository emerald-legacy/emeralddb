import Joi from 'joi'
import { CardInput } from '@5rdb/api'
import { CARD_SIDES, CARD_TYPES, FACTIONS } from '../../model/enums'

// Optional card fields are stored as NULL in the database, so the client sends them back as null.
// Joi rejects null by default, therefore every optional field explicitly allows it.
const cardFields = {
  name: Joi.string().required(),
  name_extra: Joi.string().allow('', null),
  faction: Joi.string()
    .valid(...FACTIONS)
    .required(),
  side: Joi.string()
    .valid(...CARD_SIDES)
    .required(),
  type: Joi.string()
    .valid(...CARD_TYPES)
    .required(),
  is_unique: Joi.boolean().required(),
  role_restrictions: Joi.array().items(Joi.string()),
  text: Joi.string().allow('', null),
  restricted_in: Joi.array().allow(null),
  banned_in: Joi.array().allow(null),
  allowed_clans: Joi.array().allow(null),
  traits: Joi.array().allow(null),
  cost: Joi.string().allow('', null),
  deck_limit: Joi.number().allow(null),
  influence_cost: Joi.number().allow(null),
  elements: Joi.array().allow(null),
  strength: Joi.string().allow('', null),
  glory: Joi.number().allow(null),
  fate: Joi.number().allow(null),
  honor: Joi.number().allow(null),
  influence_pool: Joi.number().allow(null),
  role_influence: Joi.number().integer().min(0).allow(null),
  influence_modifier: Joi.number().integer().allow(null),
  strength_bonus: Joi.string().allow('', null),
  military: Joi.string().allow('', null),
  political: Joi.string().allow('', null),
  military_bonus: Joi.string().allow('', null),
  political_bonus: Joi.string().allow('', null),
}

export const cardBodySchema = Joi.object<CardInput>({ id: Joi.string().required(), ...cardFields })

export const cardFieldsSchema = Joi.object<Omit<CardInput, 'id'>>(cardFields)
