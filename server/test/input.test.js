const { test, before, after, describe } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('./helpers/server');

let s, owner, teacher;
before(async () => {
    process.env.MAX_UPLOAD_MB = '1';
    s = await startServer();
    owner = await s.makeUser('student');
    teacher = await s.makeUser('teacher');
});
after(async () => { await s.stop(); });

const valid = (extra = {}) => ({ title: 'Fictional demo project', description: 'Long enough to describe the idea.', ...extra });
const create = (body, as = owner) => s.request('POST', '/api/projects', { as, body });

describe('creating a project', () => {
    test('a missing title or a short description is a 400 with a readable message', async () => {
        assert.equal((await create({ description: 'Long enough to describe the idea.' })).status, 400);
        const res = await create(valid({ description: 'short' }));
        assert.equal(res.status, 400);
        assert.match(res.data.message, /at least 10 characters/);
    });

    test('creating after a delete works, and so do several at once', async () => {
        const first = await create(valid());
        await create(valid());
        assert.equal((await s.request('DELETE', `/api/projects/${first.data.project.id}`, { as: owner })).status, 200);
        const next = await create(valid());
        assert.equal(next.status, 201);
        assert.match(next.data.project.uniqueProjectId, /-003$/);

        const burst = await Promise.all([1, 2, 3].map(() => create(valid())));
        assert.deepEqual(burst.map((r) => r.status), [201, 201, 201]);
        assert.equal(new Set(burst.map((r) => r.data.project.uniqueProjectId)).size, 3);
    });

    test('tags sent by a form arrive as a list', async () => {
        const form = new FormData();
        for (const [key, value] of Object.entries(valid({ domainTags: '["React","SQL"]' }))) form.append(key, value);
        const res = await create(form);
        assert.equal(res.status, 201);
        assert.deepEqual(res.data.project.domainTags, ['React', 'SQL']);
    });

    test('listed members are invited, never added', async () => {
        const friend = await s.makeUser('student');
        const { data } = await create(valid({ groupMembers: [friend.id] }));
        assert.equal((await s.request('GET', `/api/projects/${data.project.id}`, { as: friend })).status, 404);

        const { data: mine } = await s.request('GET', '/api/projects/invitations/me', { as: friend });
        assert.equal(mine.invitations.length, 1);
        await s.request('PATCH', `/api/projects/invitations/${mine.invitations[0].id}`, { as: friend, body: { action: 'accept' } });
        assert.equal((await s.request('GET', `/api/projects/${data.project.id}`, { as: friend })).status, 200);

        assert.equal((await create(valid({ groupMembers: [teacher.id] }))).status, 400);
    });
});

describe('uploads', () => {
    const upload = (bytes, type, name) => {
        const form = new FormData();
        for (const [key, value] of Object.entries(valid({ title: `With file ${name}` }))) form.append(key, value);
        form.append('files', new Blob([bytes], { type }), name);
        return create(form);
    };
    const PDF = '%PDF-1.4 fictional';

    test('without storage the answer says so, and no half-made project is left', async () => {
        const res = await upload(PDF, 'application/pdf', 'report.pdf');
        assert.equal(res.status, 503);
        assert.match(res.data.message, /not configured/);
        const list = await s.request('GET', `/api/projects/student/${owner.id}`, { as: owner });
        assert.doesNotMatch(list.text, /With file/);
    });

    test('a file whose content does not match its type is refused', async () => {
        const res = await upload('<html>not a pdf</html>', 'application/pdf', 'fake.pdf');
        assert.equal(res.status, 400);
        assert.match(res.data.message, /does not match/);
    });

    test('a request over the total limit is refused', async () => {
        const res = await upload(PDF + 'x'.repeat(1.5 * 1024 * 1024), 'application/pdf', 'big.pdf');
        assert.equal(res.status, 413);
    });
});

describe('reviews, deadlines and queries', () => {
    let project;
    before(async () => { project = await s.makeProject(owner, { visibility: 'public' }); });

    test('rubric scores outside 0 to 10 are refused', async () => {
        const review = (score) => s.request('POST', '/api/feedback', { as: teacher, body: { projectId: project.id, rating: 4, rubricScores: { technical: score } } });
        assert.equal((await review(9999)).status, 400);
        assert.equal((await review(-1)).status, 400);
        assert.equal((await review(10)).status, 201);
    });

    test('deadlines must be real dates', async () => {
        const set = (deadlines) => s.request('PATCH', `/api/projects/${project.id}/deadlines`, { as: teacher, body: { deadlines } });
        assert.equal((await set([{ phaseNumber: 1, deadline: 'someday' }])).status, 400);
        assert.equal((await set([])).status, 400);
        assert.equal((await set([{ phaseNumber: 1, deadline: '2027-02-01' }])).status, 200);
    });

    test('a repeated query parameter keeps its last value', async () => {
        const res = await s.request('GET', '/api/projects/search?q=nothing-like-this&q=fictional', { as: owner });
        assert.equal(res.status, 200);
        assert.ok(res.data.projects.some((p) => p.id === project.id));
    });

    test('an unknown category or broken JSON is a 400', async () => {
        assert.equal((await s.request('GET', '/api/projects?categoryId=abc', { as: owner })).status, 400);
        const res = await fetch(`${s.base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{oops' });
        assert.equal(res.status, 400);
    });
});
