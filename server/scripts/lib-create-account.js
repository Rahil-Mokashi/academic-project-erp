/**
 * Create an account from the terminal. Used by create-admin.js and create-expert.js.
 * The email and password come from the environment and the password is never printed.
 */
const bcrypt = require('bcryptjs');
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

const { eq } = require('drizzle-orm');
const { getDB } = require('../src/config/db');
const { users } = require('../src/db/schema');
const { signupSchema } = require('../src/validators/schemas');
const logger = require('../src/utils/logger');

async function createAccount({ role, prefix, username, bio }) {
    const label = role.toUpperCase();
    const parsed = signupSchema.pick({ email: true, password: true }).safeParse({
        email: process.env[`${prefix}_EMAIL`],
        password: process.env[`${prefix}_PASSWORD`],
    });
    if (!parsed.success) {
        logger.error(label, `Set ${prefix}_EMAIL and ${prefix}_PASSWORD. ${parsed.error.issues[0].path[0]}: ${parsed.error.issues[0].message}`);
        process.exit(1);
    }
    const { email, password } = parsed.data;

    try {
        const db = getDB();
        const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
        if (existing) {
            logger.warn(label, `Account already exists: ${email} (nothing changed)`);
            process.exit(0);
        }
        await db.insert(users).values({
            username, email, passwordHash: await bcrypt.hash(password, 12), role, status: 'active', branch: 'GEN', bio,
        });
        logger.success(label, `Account created: ${email}`);
        process.exit(0);
    } catch (error) {
        logger.error(label, 'Could not create the account', error);
        process.exit(1);
    }
}

module.exports = { createAccount };
