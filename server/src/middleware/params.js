const MAX_ID = 2147483647; // Postgres integer

/** router.param() handler: numeric IDs only, so "abc" is a 400 and not a database error. */
function requireNumericId(req, res, next, value) {
    if (!/^\d+$/.test(value) || Number(value) < 1 || Number(value) > MAX_ID) {
        return res.status(400).json({ message: 'Invalid ID.' });
    }
    next();
}

module.exports = { requireNumericId };
