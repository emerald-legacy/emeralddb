// The pack size is computed from cards_in_packs (see getAllPacks/getPack)
exports.up = function (knex) {
  return knex.schema.alterTable('packs', function (table) {
    table.dropColumn('size')
  })
}

exports.down = function (knex) {
  return knex.schema.alterTable('packs', function (table) {
    table.integer('size')
  })
}
