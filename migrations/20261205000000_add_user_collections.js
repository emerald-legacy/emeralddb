exports.up = async function (knex) {
  await knex.raw(`
    CREATE TABLE user_collections (
      user_id uuid PRIMARY KEY REFERENCES users (public_id) ON DELETE CASCADE,
      -- NULL until the player saves a collection: "never set up", not "owns nothing"
      updated_at timestamptz,
      -- Packs the player has been told about, so a pack imported after its release date
      -- still counts as new
      acknowledged_pack_ids varchar(255)[] NOT NULL DEFAULT '{}'
    );
    CREATE TABLE user_packs (
      user_id uuid NOT NULL REFERENCES users (public_id) ON DELETE CASCADE,
      pack_id varchar(255) NOT NULL REFERENCES packs (id) ON DELETE CASCADE,
      quantity smallint NOT NULL DEFAULT 1 CHECK (quantity BETWEEN 1 AND 3),
      PRIMARY KEY (user_id, pack_id)
    );
  `)
}

exports.down = async function (knex) {
  await knex.raw(`
    DROP TABLE user_packs;
    DROP TABLE user_collections;
  `)
}
