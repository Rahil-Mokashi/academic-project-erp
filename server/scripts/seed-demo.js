/**
 * Extra fictional accounts and records on top of the seeded sheet, so every
 * role in demo mode has something to look at. Everybody here is invented.
 */
const bcrypt = require('bcryptjs');
const { eq, asc } = require('drizzle-orm');
const { users, projects } = require('../src/db/schema');

const DEMO_PASSWORD = 'Password@123';

const ACCOUNTS = [
    { username: 'Demo Admin', email: 'admin@example.com', role: 'admin', branch: 'CSBS' },
    { username: 'Demo Expert', email: 'expert@example.com', role: 'expert', branch: null },
    { username: 'Prof. Demo Newcomer', email: 'newteacher@example.com', role: 'teacher', branch: 'CSBS', status: 'pending' },
];

async function seedDemo(db) {
    const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
    await db.insert(users).values(ACCOUNTS.map((account) => ({ ...account, passwordHash })));

    // The sheet marks every project approved and public. Vary that, so queues,
    // privacy and "needs revision" can be seen.
    const all = await db.select().from(projects).orderBy(asc(projects.id));
    const change = (index, values) => all[index] && db.update(projects).set(values).where(eq(projects.id, all[index].id));
    await change(1, { status: 'under_review' });
    await change(2, { status: 'needs_revision' });
    await change(4, { status: 'pending', visibility: 'private' });
    return all;
}

module.exports = { seedDemo, DEMO_PASSWORD };
