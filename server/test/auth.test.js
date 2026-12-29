const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { eq } = require('drizzle-orm');
process.env.AUTH_RATE_LIMIT = '50';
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

test('a new teacher or expert waits for an admin', async () => {
    const admin = await s.makeUser('admin');
    const student = await s.makeUser('student');
    const login = (email) => s.request('POST', '/api/auth/login', { body: { email, password: 'DemoPass123' } });

    const created = await signup('teacher', 'new.teacher@example.com');
    assert.equal(created.status, 201);
    assert.equal(created.data.user.status, 'pending');
    await signup('expert', 'new.expert@example.com');
    assert.equal((await login('new.teacher@example.com')).status, 403);

    // Not offered as a mentor yet, and only admins may decide
    const teachers = await s.request('GET', '/api/users/teachers', { as: student });
    assert.doesNotMatch(teachers.text, /new\.teacher/);
    assert.equal((await s.request('GET', '/api/admin/approvals', { as: student })).status, 403);

    const waiting = await s.request('GET', '/api/admin/approvals', { as: admin });
    assert.deepEqual(waiting.data.accounts.map((a) => a.email), ['new.teacher@example.com', 'new.expert@example.com']);
    const [teacher, expert] = waiting.data.accounts;
    const decide = (id, action) => s.request('PATCH', `/api/admin/approvals/${id}`, { as: admin, body: { action } });
    assert.equal((await decide(teacher.id, 'approve')).status, 200);
    assert.equal((await decide(expert.id, 'reject')).status, 200);
    assert.equal((await decide(expert.id, 'approve')).status, 404); // already decided
    assert.equal((await login('new.teacher@example.com')).status, 200);
    assert.equal((await login('new.expert@example.com')).status, 403);
});

test('a refresh token stops working when the account is no longer active', async () => {
    const teacher = await s.makeUser('teacher');
    const login = await s.request('POST', '/api/auth/login', { body: { email: teacher.email, password: s.PASSWORD } });
    await s.db.update(s.schema.users).set({ status: 'rejected' }).where(eq(s.schema.users.id, teacher.id));
    const res = await s.request('POST', '/api/auth/refresh', { body: { refreshToken: login.data.refreshToken } });
    assert.equal(res.status, 401);
});

test('production refuses to start without both JWT secrets', () => {
    const start = (env) => spawnSync(process.execPath, ['-e', "require('./src/app')"], {
        cwd: path.join(__dirname, '..'),
        env: { PATH: process.env.PATH, NODE_ENV: 'production', ...env },
        encoding: 'utf8',
    });
    const missing = start({ JWT_SECRET: 'only-one' });
    assert.notEqual(missing.status, 0);
    assert.match(missing.stderr, /JWT_REFRESH_SECRET must be set/);
    assert.equal(start({ JWT_SECRET: 'a', JWT_REFRESH_SECRET: 'b' }).status, 0);
});
