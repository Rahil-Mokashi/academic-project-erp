const { and, eq } = require('drizzle-orm');
const { users, notifications } = require('../db/schema');

/** Send one in-app notification to each user ID. */
async function notifyUsers(db, userIds, title, message, type = 'info') {
    if (userIds.length === 0) return;
    await db.insert(notifications).values(userIds.map((userId) => ({ userId, title, message, type })));
}

async function notifyAdmins(db, title, message) {
    const admins = await db.select({ id: users.id }).from(users)
        .where(and(eq(users.role, 'admin'), eq(users.status, 'active')));
    await notifyUsers(db, admins.map((a) => a.id), title, message);
}

module.exports = { notifyUsers, notifyAdmins };
