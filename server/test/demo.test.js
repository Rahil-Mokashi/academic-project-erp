const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');

const script = path.join(__dirname, '..', 'scripts', 'demo.js');

test('demo mode refuses production', () => {
    const run = spawnSync(process.execPath, [script], { env: { PATH: process.env.PATH, NODE_ENV: 'production' }, encoding: 'utf8' });
    assert.equal(run.status, 1);
    assert.match(run.stderr, /refuses to run/);
});

test('demo mode starts with no settings and a seeded student can sign in', { timeout: 60000 }, async (t) => {
    const port = 5000 + Math.floor(Math.random() * 20000) + 10000;
    const child = spawn(process.execPath, [script], { env: { PATH: process.env.PATH, PORT: String(port) } });
    t.after(() => child.kill());
    await new Promise((resolve, reject) => {
        let output = '';
        child.stdout.on('data', (chunk) => { output += chunk; if (output.includes('APRS demo on')) resolve(); });
        child.on('exit', () => reject(new Error(`demo stopped early: ${output.slice(-500)}`)));
    });
    for (const email of ['RBT24DEMO001', 'demoguidea@example.com', 'expert@example.com', 'admin@example.com']) {
        const res = await fetch(`http://127.0.0.1:${port}/api/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password: 'Password@123' }),
        });
        assert.equal(res.status, 200, email);
    }
});
