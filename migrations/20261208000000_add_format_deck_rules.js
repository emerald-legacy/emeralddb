// The deck rules that were in the code per format id, with the values they had there
exports.up = async function (knex) {
  await knex.schema.alterTable('formats', (table) => {
    table.smallint('deck_minimum').notNullable().defaultTo(40).checkPositive()
    table.smallint('deck_maximum').notNullable().defaultTo(45)
    table.smallint('max_copies').notNullable().defaultTo(3).checkPositive()
    // NULL: every card type
    table.specificType('card_types', 'varchar(255)[]')
    // NULL: the stronghold's influence pool
    table.smallint('fixed_influence')
    // Rally cards don't count towards the dynasty deck's minimum: each copy raises it by one
    table.boolean('rally_raises_minimum').notNullable().defaultTo(false)
    // Each copy of a Rally card raises both decks' maximum by one
    table.boolean('rally_raises_maximum').notNullable().defaultTo(false)
    table.boolean('uses_rotation').notNullable().defaultTo(false)
    // Knex puts the predicate into the SQL as it is: its bindings aren't used
    table.check('deck_minimum <= deck_maximum', {}, 'formats_deck_size_check')
    table.check('fixed_influence >= 0', {}, 'formats_fixed_influence_check')
  })

  await knex('formats')
    .where('id', 'emerald')
    .update({ rally_raises_minimum: true, uses_rotation: true })
  await knex('formats')
    .where('id', 'obsidian')
    .update({ rally_raises_minimum: true, rally_raises_maximum: true, max_copies: 2 })
  await knex('formats')
    .where('id', 'skirmish')
    .update({
      deck_minimum: 30,
      deck_maximum: 35,
      max_copies: 2,
      fixed_influence: 6,
      card_types: ['character', 'event', 'attachment', 'holding'],
    })
}

exports.down = async function (knex) {
  await knex.schema.alterTable('formats', (table) => {
    table.dropChecks(['formats_deck_size_check', 'formats_fixed_influence_check'])
    table.dropColumns(
      'deck_minimum',
      'deck_maximum',
      'max_copies',
      'card_types',
      'fixed_influence',
      'rally_raises_minimum',
      'rally_raises_maximum',
      'uses_rotation'
    )
  })
}
