const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('./helpers/server');

let s;
before(async () => { s = await startServer(); });
after(async () => { await s.stop(); });

const signup = (role, email) => s.request('POST', '/api/auth/signup', {
    body: { username: 'Demo Person', email, password: 'DemoPass123', role, branch: 'CSBS' },
});

test('nobody can sign themselves up as an admin', async () => {
    const res = await signup('admin', 'wants.admin@example.com');
    assert.equal(res.status, 400);
    const login = await s.request('POST', '/api/auth/login', { body: { email: 'wants.admin@example.com', password: 'DemoPass123' } });
    assert.equal(login.status, 400);
});

test('students can still sign up and log in', async () => {
    assert.equal((await signup('student', 'new.student@example.com')).status, 201);
    const login = await s.request('POST', '/api/auth/login', { body: { email: 'new.student@example.com', password: 'DemoPass123' } });
    assert.equal(login.status, 200);
    assert.ok(login.data.accessToken);
});
