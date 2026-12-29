const fs = require('fs');
const path = require('path');

const MIGRATIONS_DIR = path.join(__dirname, '..', '..', 'drizzle');

/** Read every migration in order, split on drizzle-kit's statement separator. */
function readMigrations(dir = MIGRATIONS_DIR) {
    return fs.readdirSync(dir)
        .filter((file) => file.endsWith('.sql'))
        .sort()
        .map((file) => ({
            file,
            statements: fs.readFileSync(path.join(dir, file), 'utf8')
                .split('--> statement-breakpoint')
                .map((statement) => statement.trim())
                .filter(Boolean),
        }));
}

module.exports = { readMigrations };
