const { test, before, after, describe } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('./helpers/server');
const { buildPassport } = require('../src/services/skillPassport');

const phases = (done) => [1, 2, 3, 4, 5, 6].map((n) => ({ phaseNumber: n, phaseName: `Phase ${n}`, completed: n <= done }));
const project = (overrides) => ({ id: 1, title: 'Fictional', domainTags: ['SQL'], teamSize: 1, phases: phases(0), reviews: [], ...overrides });
const rubric = { reviewerRole: 'teacher', rubricScores: { technical: 8, completion: 7 }, createdAt: '2026-12-01' };
const only = (input) => buildPassport(input)[0];

describe('the three states', () => {
    test('claimed: on the profile only, or on a project with no finished phase', () => {
        const bare = only({ claimedSkills: ['SQL'] });
        assert.equal(bare.state, 'claimed');
        assert.match(bare.nextStep, /Tag this skill/);
        const started = only({ projects: [project()] });
        assert.equal(started.state, 'claimed');
        assert.match(started.nextStep, /first phase/);
    });

    test('built: a finished phase, but no rubric review', () => {
        const built = only({ projects: [project({ phases: phases(2) })] });
        assert.equal(built.state, 'built');
        assert.match(built.nextStep, /mentor/);
        const starsOnly = only({ projects: [project({ phases: phases(2), reviews: [{ ...rubric, rubricScores: {} }] })] });
        assert.equal(starsOnly.state, 'built');
    });

    test('reviewed: the same project has both', () => {
        const reviewed = only({ projects: [project({ phases: phases(1), reviews: [rubric] })] });
        assert.equal(reviewed.state, 'reviewed');
        assert.equal(reviewed.nextStep, null);
        assert.equal(reviewed.evidence[0].reviews[0].averageScore, 7.5);

        // A review on one project and phases on another do not add up
        const split = only({ projects: [project({ reviews: [rubric] }), project({ id: 2, phases: phases(3) })] });
        assert.equal(split.state, 'built');
    });

    test('spelling differences are one skill, and strongest evidence comes first', () => {
        const list = buildPassport({ claimedSkills: ['react', ' sql '], projects: [project({ domainTags: ['SQL', 'sql'], phases: phases(1) })] });
        assert.deepEqual(list.map((s) => [s.name, s.state, s.evidence.length]), [['sql', 'built', 1], ['react', 'claimed', 0]]);
    });
});

describe('passport over HTTP', () => {
    let s, owner, mate, stranger, link;
    before(async () => {
        s = await startServer();
        const personal = (n) => ({ prn: `RBT24DEMO90${n}`, mobile: '0000012345', skills: ['Writing'] });
        owner = await s.makeUser('student', personal(1));
        mate = await s.makeUser('student', personal(2));
        stranger = await s.makeUser('student');
        const teacher = await s.makeUser('teacher');
        const shown = await s.makeProject(owner, { title: 'Open work', visibility: 'public', domainTags: ['SQL'] });
        const hidden = await s.makeProject(owner, { title: 'Hidden work', status: 'approved', domainTags: ['Secret Tag'] });
        await s.addMember(shown, mate);
        for (const p of [shown, hidden]) {
            await s.request('PATCH', `/api/projects/${p.id}/phase`, { as: owner, body: { phase: '1', completed: true } });
            await s.request('POST', '/api/feedback', { as: teacher, body: { projectId: p.id, rubricScores: { technical: 8 }, comment: 'Private remark' } });
        }
    });
    after(async () => { await s.stop(); });

    test('group work counts for every accepted member and says how many shared it', async () => {
        for (const student of [owner, mate]) {
            const { data } = await s.request('GET', `/api/passport/${student.id}`, { as: student });
            const sql = data.passport.skills.find((x) => x.name === 'SQL');
            assert.equal(sql.state, 'reviewed');
            assert.equal(sql.evidence[0].teamSize, 2);
        }
    });

    test('other signed-in people see public work only', async () => {
        const own = await s.request('GET', `/api/passport/${owner.id}`, { as: owner });
        assert.match(own.text, /Hidden work/);
        const other = await s.request('GET', `/api/passport/${owner.id}`, { as: stranger });
        assert.doesNotMatch(other.text, /Hidden work|Secret Tag/);
    });

    test('the shared page needs no login and holds no private detail', async () => {
        const created = await s.request('POST', '/api/passport/share', { as: owner });
        link = created.data.token;
        const res = await s.request('GET', `/api/public/passport/${link}`);
        assert.equal(res.status, 200);
        assert.match(res.text, /Open work/);
        assert.doesNotMatch(res.text, /@example\.com|RBT24DEMO90|0000012345|Hidden work|Secret Tag|Private remark|nextStep/);
        assert.equal(res.headers.get('x-robots-tag'), 'noindex');

        const [row] = await s.db.select().from(s.schema.passportShares);
        assert.notEqual(row.tokenHash, link); // only the hash is stored
    });

    test('a replaced or revoked link gives 404', async () => {
        const { data } = await s.request('POST', '/api/passport/share', { as: owner });
        assert.equal((await s.request('GET', `/api/public/passport/${link}`)).status, 404);
        assert.equal((await s.request('GET', `/api/public/passport/${data.token}`)).status, 200);
        await s.request('DELETE', '/api/passport/share', { as: owner });
        assert.equal((await s.request('GET', `/api/public/passport/${data.token}`)).status, 404);
        assert.equal((await s.request('GET', '/api/public/passport/made-up')).status, 404);
    });
});
