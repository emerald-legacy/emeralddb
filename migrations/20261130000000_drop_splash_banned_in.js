// Splash bans were dropped from the Emerald Legacy rules; no card has one
exports.up = function (knex) {
  return knex.schema.alterTable('cards', function (table) {
    table.dropColumn('splash_banned_in')
  })
}

exports.down = function (knex) {
  return knex.schema.alterTable('cards', function (table) {
    table.specificType('splash_banned_in', 'varchar(255)[]')
  })
}
