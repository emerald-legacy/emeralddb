// The influence that was in the code per card id, with the values it had there
exports.up = async function (knex) {
  await knex.schema.alterTable('cards', (table) => {
    // Added to the deck's influence by the role
    table.smallint('role_influence')
    // Added to the deck's influence by each copy of the card
    table.smallint('influence_modifier')
    // Knex puts the predicate into the SQL as it is
    table.check("role_influence IS NULL OR type = 'role'", {}, 'cards_role_influence_check')
  })

  await knex('cards')
    .where('type', 'role')
    .whereLike('id', '%support%')
    .update({ role_influence: 8 })
  await knex('cards')
    .where('type', 'role')
    .whereLike('id', '%keeper%')
    .update({ role_influence: 3 })
  await knex('cards').where('id', 'yatakabune-port').update({ influence_modifier: 4 })
}

exports.down = async function (knex) {
  await knex.schema.alterTable('cards', (table) => {
    table.dropChecks(['cards_role_influence_check'])
    table.dropColumns('role_influence', 'influence_modifier')
  })
}
