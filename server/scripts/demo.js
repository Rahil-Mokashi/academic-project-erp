/**
 * npm run demo: the whole server with fictional data and no cloud account.
 * Postgres runs inside this process and everything is forgotten on exit.
 */
if (process.env.NODE_ENV === 'production') {
    console.error('Demo mode has published passwords, so it refuses to run with NODE_ENV=production.');
    process.exit(1);
}

// .env is not read, and cloud keys from the shell are dropped, so a demo can
// never touch a real database, bucket or inbox.
process.env.NODE_ENV = 'development';
for (const name of ['DATABASE_URL', 'R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'RESEND_API_KEY']) {
    delete process.env[name];
}
process.env.CORS_ORIGINS ||= 'http://localhost:5173,http://localhost:4173,http://localhost:3000';

const { createEmbeddedDb } = require('../src/config/embeddedDb');
const { useDatabase } = require('../src/config/db');
const { seed } = require('./seed-data');
const { seedDemo, DEMO_PASSWORD } = require('./seed-demo');

const PORT = process.env.PORT || 5000;

(async () => {
    const { db } = await createEmbeddedDb();
    useDatabase(db);
    await seed(db);
    await seedDemo(db);
    require('../src/app').listen(PORT, () => {
        console.log(`
APRS demo on http://localhost:${PORT} (fictional data, kept in memory, gone when you stop it)
Start the client with "npm run dev" in client/, then sign in with password ${DEMO_PASSWORD}:

  student   RBT24DEMO001
  teacher   demoguidea@example.com
  expert    expert@example.com
  admin     admin@example.com
`);
    });
})().catch((error) => {
    console.error('Demo could not start:', error);
    process.exit(1);
});
