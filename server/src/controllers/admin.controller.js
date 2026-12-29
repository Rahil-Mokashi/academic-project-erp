const { eq, and, asc } = require('drizzle-orm');
const { getDB } = require('../config/db');
const { users } = require('../db/schema');
const { notifyUsers } = require('../utils/notify');
const logger = require('../utils/logger');

/**
 * GET /api/admin/approvals
 * Teacher and expert accounts waiting for a decision, oldest first.
 */
const getPendingAccounts = async (req, res) => {
    try {
        const accounts = await getDB().select({
            id: users.id,
            username: users.username,
            email: users.email,
            role: users.role,
            branch: users.branch,
            createdAt: users.createdAt,
        }).from(users).where(eq(users.status, 'pending')).orderBy(asc(users.createdAt));
        res.status(200).json({ accounts });
    } catch (error) {
        logger.error('ADMIN', 'List pending accounts failed', error);
        res.status(500).json({ message: 'Internal Server Error.' });
    }
};

/**
 * PATCH /api/admin/approvals/:id
 * Body: { action: 'approve' | 'reject' }
 */
const decideAccount = async (req, res) => {
    try {
        const db = getDB();
        const approved = req.body.action === 'approve';
        const [account] = await db.update(users)
            .set({ status: approved ? 'active' : 'rejected', updatedAt: new Date() })
            .where(and(eq(users.id, Number(req.params.id)), eq(users.status, 'pending')))
            .returning({ id: users.id, username: users.username, role: users.role, status: users.status });
        if (!account) return res.status(404).json({ message: 'No account is waiting under this ID.' });

        if (approved) await notifyUsers(db, [account.id], 'Account approved', 'An admin approved your account. Welcome to APRS.', 'success');
        logger.success('ADMIN', `Account id=${account.id} ${account.status}`, `by user=${req.user.id}`);
        res.status(200).json({ message: approved ? 'Account approved.' : 'Account rejected.', account });
    } catch (error) {
        logger.error('ADMIN', 'Account decision failed', error);
        res.status(500).json({ message: 'Internal Server Error.' });
    }
};

module.exports = { getPendingAccounts, decideAccount };
