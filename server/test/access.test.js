const { test, before, after, describe } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('./helpers/server');

let s, owner, member, invited, outsider, otherBranch, teacher, expert;
let secret, approvedPrivate, open, department;

before(async () => {
    s = await startServer();
    owner = await s.makeUser('student');
    member = await s.makeUser('student');
    invited = await s.makeUser('student');
    outsider = await s.makeUser('student');
    otherBranch = await s.makeUser('student', { branch: 'IT' });
    teacher = await s.makeUser('teacher');
    expert = await s.makeUser('expert');
    secret = await s.makeProject(owner, { title: 'Hidden fictional title', domainTags: ['Secret Tag'] });
    approvedPrivate = await s.makeProject(owner, { title: 'Approved but hidden', status: 'approved' });
    open = await s.makeProject(owner, { visibility: 'public', status: 'approved' });
    department = await s.makeProject(owner, { visibility: 'department' });
    await s.addMember(secret, member);
    await s.addMember(secret, invited, 'invited');
});
after(async () => { await s.stop(); });

const status = async (method, path, as, body) => (await s.request(method, path, { as, body })).status;

describe('private projects', () => {
    test('the owner, accepted members and teachers can read one', async () => {
        for (const user of [owner, member, teacher]) {
            assert.equal(await status('GET', `/api/projects/${secret.id}`, user), 200);
        }
    });

    test('other students, invited students and experts get 404', async () => {
        for (const user of [outsider, invited, expert]) {
            assert.equal(await status('GET', `/api/projects/${secret.id}`, user), 404);
            assert.equal(await status('GET', `/api/projects/${approvedPrivate.id}`, user), 404);
        }
    });

    test('they never appear in lists for an outsider or an expert', async () => {
        for (const user of [outsider, expert]) {
            for (const path of ['/api/projects?limit=100', `/api/projects/student/${owner.id}`, '/api/projects/search?q=hidden']) {
                const res = await s.request('GET', path, { as: user });
                assert.equal(res.status, 200);
                assert.doesNotMatch(res.text, /hidden/i, path);
            }
        }
    });

    test('an outsider cannot fork one, read its files or read its feedback', async () => {
        const [file] = await s.db.insert(s.schema.projectFiles).values({
            projectId: approvedPrivate.id, filename: 'a.pdf', originalName: 'a.pdf', r2Key: 'projects/a.pdf', fileSize: 1, fileType: 'application/pdf',
        }).returning();
        assert.equal(await status('POST', `/api/projects/${approvedPrivate.id}/fork`, outsider), 404);
        assert.equal(await status('GET', `/api/files/by-id/${file.id}`, outsider), 404);
        assert.equal(await status('GET', '/api/files/a.pdf', outsider), 404);
        assert.equal(await status('GET', `/api/feedback/project/${approvedPrivate.id}`, outsider), 404);
        assert.equal(await status('GET', `/api/feedback/project/${approvedPrivate.id}`, owner), 200);
    });
});

test('department projects are visible inside the branch only', async () => {
    assert.equal(await status('GET', `/api/projects/${department.id}`, outsider), 200);
    assert.equal(await status('GET', `/api/projects/${department.id}`, otherBranch), 404);
    assert.equal(await status('GET', `/api/projects/${department.id}`, expert), 404);
});

test('public projects show outsiders no email addresses', async () => {
    const res = await s.request('GET', `/api/projects/${open.id}`, { as: outsider });
    assert.equal(res.status, 200);
    assert.doesNotMatch(res.text, /@example\.com/);
});

test('an expert can review a public project but not a private one', async () => {
    const review = (projectId) => status('POST', '/api/feedback', expert, { projectId, rating: 4, comment: 'Fine.' });
    assert.equal(await review(open.id), 201);
    assert.equal(await review(secret.id), 404);
});

describe('changing projects', () => {
    test('an expert can never edit, tick phases on or delete a project', async () => {
        for (const project of [open, secret]) {
            assert.equal(await status('PATCH', `/api/projects/${project.id}`, expert, { title: 'Changed by expert' }), 403);
            assert.equal(await status('PATCH', `/api/projects/${project.id}/phase`, expert, { phase: '1', completed: true }), 403);
            assert.equal(await status('PATCH', `/api/projects/${project.id}/phases`, expert, { phases: [{ phaseNumber: 1, completed: true }] }), 403);
            assert.equal(await status('PATCH', `/api/projects/${project.id}/status`, expert, { status: 'approved' }), 403);
            assert.equal(await status('DELETE', `/api/projects/${project.id}`, expert), 403);
        }
        const res = await s.request('GET', `/api/projects/${open.id}`, { as: owner });
        assert.equal(res.data.project.title, open.title);
        assert.equal(res.data.project.phases[0].completed, false);
    });

    test('a student cannot change somebody else\'s project, and the owner can', async () => {
        assert.equal(await status('PATCH', `/api/projects/${open.id}`, outsider, { title: 'Changed by outsider' }), 403);
        assert.equal(await status('DELETE', `/api/projects/${open.id}`, outsider), 403);
        assert.equal(await status('PATCH', `/api/projects/${open.id}`, owner, { title: 'Renamed by owner' }), 200);
        assert.equal(await status('PATCH', `/api/projects/${open.id}`, teacher, { title: 'Corrected by teacher' }), 200);
    });
});

describe('records about a student', () => {
    test('another student or an expert cannot read them; the student and teachers can', async () => {
        for (const path of [`/api/analytics/skills/${owner.id}`, `/api/analytics/student-summary/${owner.id}`, `/api/students/${owner.id}/skills`]) {
            assert.equal(await status('GET', path, outsider), 403, path);
            assert.equal(await status('GET', path, expert), 403, path);
            assert.equal(await status('GET', path, owner), 200, path);
            assert.equal(await status('GET', path, teacher), 200, path);
        }
    });

    test('the leaderboard shows an expert no private work or email', async () => {
        const res = await s.request('GET', '/api/analytics/top-students', { as: expert });
        assert.equal(res.status, 200);
        assert.doesNotMatch(res.text, /Secret Tag|@example\.com/);
        assert.equal(await status('GET', '/api/analytics/top-students', outsider), 403);
    });

    test('overdue phases are limited to the student\'s own teams', async () => {
        await s.db.update(s.schema.projectPhases).set({ deadline: new Date('2026-01-01') });
        const mine = await s.request('GET', '/api/projects/overdue', { as: member });
        assert.deepEqual([...new Set(mine.data.overdue.map((o) => o.projectId))], [secret.id]);
        const none = await s.request('GET', `/api/projects/overdue?studentId=${owner.id}`, { as: outsider });
        assert.equal(none.data.overdue.length, 0);
        assert.equal(await status('GET', '/api/projects/overdue', expert), 403);
    });
});

test('the portfolio needs a login and leaves out private work, even when approved', async () => {
    assert.equal(await status('GET', `/api/portfolio/${owner.id}`), 401);
    const res = await s.request('GET', `/api/portfolio/${owner.id}`, { as: outsider });
    assert.equal(res.status, 200);
    assert.deepEqual(res.data.portfolio.projects.map((p) => p.id), [open.id]);
});

test('a malformed ID is a 400, not a database error', async () => {
    assert.equal(await status('GET', '/api/projects/abc', owner), 400);
    assert.equal(await status('GET', '/api/projects/99999999999', owner), 400);
});
