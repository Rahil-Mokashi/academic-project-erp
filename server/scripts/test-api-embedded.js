// Runs the test-api.js checks against the real app on in-memory Postgres.
const { startServer } = require('../test/helpers/server');

process.env.AUTH_RATE_LIMIT = '100';

(async () => {
    const server = await startServer();
    const admin = await server.makeUser('admin');
    Object.assign(process.env, { API_BASE: server.base, ADMIN_EMAIL: admin.email, ADMIN_PASSWORD: server.PASSWORD });
    const failures = await require('./test-api').run();
    await server.stop();
    process.exit(failures > 0 ? 1 : 0);
})();
