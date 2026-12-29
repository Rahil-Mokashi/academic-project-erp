// Usage: EXPERT_EMAIL=... EXPERT_PASSWORD=... node -r ./scripts/dns-fix.js scripts/create-expert.js
const { createAccount } = require('./lib-create-account');

createAccount({
    role: 'expert',
    prefix: 'EXPERT',
    username: 'Industry Expert',
    bio: 'Industry Expert reviewer for Rajarshi Shahu College of Engineering portfolios.',
});
