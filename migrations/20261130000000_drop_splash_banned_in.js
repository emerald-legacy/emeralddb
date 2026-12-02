// Splash bans only existed in Emerald Legacy and were dropped from its rules. No card has
// one anymore, so the column and everything built on it go.
exports.up = function (knex) {
  return knex.schema.alterTable('cards', function (table) {
    table.dropColumn('splash_banned_in')
  })
}

// Restores the empty column, as it was created in 20210604080549_add_splash_banned_column
exports.down = function (knex) {
  return knex.schema.alterTable('cards', function (table) {
    table.specificType('splash_banned_in', 'varchar(255)[]')
  })
}
