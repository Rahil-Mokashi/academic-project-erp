/** Drizzle wraps driver errors, so the Postgres code can be on the error or its cause. */
const isUniqueViolation = (error) => (error.cause?.code || error.code) === '23505';

module.exports = { isUniqueViolation };
