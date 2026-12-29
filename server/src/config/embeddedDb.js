const schema = require('../db/schema');
const { readMigrations } = require('../db/migrations');

/**
 * Real Postgres compiled to WebAssembly, held in memory. Used by the tests and
 * by demo mode, so neither needs a cloud account. Data is lost on exit.
 * PGlite is a dev dependency, so it is required lazily.
 */
async function createEmbeddedDb() {
    const { PGlite } = require('@electric-sql/pglite');
    const { drizzle } = require('drizzle-orm/pglite');

    const client = new PGlite();
    for (const { statements } of readMigrations()) {
        for (const statement of statements) await client.exec(statement);
    }
    return { db: drizzle(client, { schema }), close: () => client.close() };
}

module.exports = { createEmbeddedDb };
