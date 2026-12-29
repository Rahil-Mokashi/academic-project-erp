// Usage: ADMIN_EMAIL=... ADMIN_PASSWORD=... node -r ./scripts/dns-fix.js scripts/create-admin.js
const { createAccount } = require('./lib-create-account');

createAccount({
    role: 'admin',
    prefix: 'ADMIN',
    username: 'System Admin',
    bio: 'APRS Platform Administrator for Rajarshi Shahu College of Engineering.',
});
