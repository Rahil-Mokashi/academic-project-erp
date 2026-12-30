// Regressions found in review: personal data or private work reaching the wrong role.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { startServer } = require('./helpers/server');

let s, owner, outsider, teacher, expert, hidden;
before(async () => {
    s = await startServer();
    owner = await s.makeUser('student', { email: 'canary.address@example.com', prn: 'DEMO-PRN-1' });
    outsider = await s.makeUser('student');
    teacher = await s.makeUser('teacher');
    expert = await s.makeUser('expert');
    hidden = await s.makeProject(owner, { domainTags: ['Hidden Tag'] });
    await s.makeProject(owner, { visibility: 'public', domainTags: ['Open Tag'] });
});
after(async () => { await s.stop(); });

test('the project list shows owner emails to staff only', async () => {
    for (const user of [outsider, expert]) {
        const res = await s.request('GET', '/api/projects', { as: user });
        assert.equal(res.data.projects.length, 1);
        assert.ok(!res.text.includes(owner.email));
    }
    assert.ok((await s.request('GET', '/api/projects', { as: teacher })).text.includes(owner.email));
});

test('an expert cannot find people by email', async () => {
    const find = async (as) => (await s.request('GET', '/api/users/search?q=canary.address', { as })).data.users.length;
    assert.equal(await find(expert), 0);
    assert.equal(await find(teacher), 1);
});

test('branch figures for experts leave private projects out', async () => {
    const stats = async (as) => s.request('GET', '/api/analytics/department/CSBS', { as });
    const seen = await stats(expert);
    assert.equal(seen.data.totalProjects, 1);
    assert.ok(!seen.text.includes('Hidden Tag'));
    assert.equal((await stats(teacher)).data.totalProjects, 2);
});

test('staff cannot make a private project public', async () => {
    const patch = (as, body) => s.request('PATCH', `/api/projects/${hidden.id}`, { as, body });
    assert.equal((await patch(teacher, { visibility: 'public' })).status, 403);
    assert.equal((await patch(teacher, { title: 'Corrected title' })).status, 200);
    assert.equal((await patch(owner, { visibility: 'department' })).status, 200);
});

test('a fork does not stop the original from being deleted', async () => {
    const original = await s.makeProject(owner, { visibility: 'public', status: 'approved' });
    const fork = await s.request('POST', `/api/projects/${original.id}/fork`, { as: outsider });
    assert.equal((await s.request('DELETE', `/api/projects/${original.id}`, { as: owner })).status, 200);
    assert.equal((await s.request('GET', `/api/projects/${fork.data.project.id}`, { as: outsider })).status, 200);
});

test('a PRN cannot imitate an email or belong to two people', async () => {
    const setPrn = async (prn) => (await s.request('PATCH', '/api/users/me', { as: outsider, body: { prn } })).status;
    assert.equal(await setPrn(owner.email), 400);
    assert.equal(await setPrn(owner.prn), 400);
    assert.equal(await setPrn('DEMO-PRN-2'), 200);
});

test('link tokens are not written to the log', () => {
    const logger = require('../src/utils/logger');
    const seen = [];
    logger.http = (method, url) => seen.push(url);
    const requestLogger = require('../src/middleware/requestLogger');
    for (const originalUrl of ['/api/public/passport/abc123', '/api/auth/reset-password/abc123?x=1', '/api/projects/7']) {
        const res = { end() {} };
        requestLogger({ method: 'GET', originalUrl }, res, () => res.end());
    }
    assert.deepEqual(seen, ['/api/public/passport/[hidden]', '/api/auth/reset-password/[hidden]?x=1', '/api/projects/7']);
});

test('production refuses example secrets and one secret used twice', () => {
    const load = (JWT_SECRET, JWT_REFRESH_SECRET) => spawnSync(process.execPath, ['-e', "require('./src/middleware/auth.middleware')"], {
        cwd: path.join(__dirname, '..'),
        env: { ...process.env, NODE_ENV: 'production', JWT_SECRET, JWT_REFRESH_SECRET },
    }).status;
    assert.notEqual(load('your-jwt-secret-at-least-32-chars-long', 'b'.repeat(40)), 0);
    assert.notEqual(load('a'.repeat(40), 'a'.repeat(40)), 0);
    assert.equal(load('a'.repeat(40), 'b'.repeat(40)), 0);
});
