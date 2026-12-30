const { test, before, after, describe } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('./helpers/server');
const { buildIndex, findSimilar, tokenize, titleSimilarity, COSINE_THRESHOLD, TITLE_THRESHOLD } = require('../src/services/similarity');
const { tune } = require('../scripts/eval-similarity');

const index = buildIndex([
    { id: 1, title: 'Smart Attendance System using Face Recognition', description: 'Marks attendance from a camera.' },
    { id: 2, title: 'Supply Chain Tracking on Blockchain', description: 'Records each hand-over of goods.' },
    { id: 3, title: 'शहरी बाढ़ पूर्वानुमान', description: '' },
    { id: 4, title: 'Recycled Aggregate Concrete Study', description: '' },
]);
const ids = (title, description = '') => findSimilar(index, { title, description }).map((m) => m.id);

test('reordered words match, with the words that explain why', () => {
    const [match] = findSimilar(index, { title: 'Face recognition for smart attendance' });
    assert.equal(match.id, 1);
    assert.deepEqual([...match.sharedTerms].sort(), ['attendance', 'face', 'recognition', 'smart']);
});

test('a title with typos still matches by spelling', () => {
    const [match] = findSimilar(index, { title: 'Suply Chian Tracking on Blokchain' });
    assert.equal(match.id, 2);
    assert.ok(match.title >= TITLE_THRESHOLD && match.cosine < COSINE_THRESHOLD);
});

test('an unrelated title and empty input match nothing', () => {
    assert.deepEqual(ids('Music recommendation for joggers'), []);
    assert.deepEqual(ids(''), []);
    assert.deepEqual(ids('   ', 'attendance camera'), []);
    assert.deepEqual(ids('the of and'), []);
    assert.deepEqual(findSimilar(buildIndex([]), { title: 'Anything' }), []);
});

test('other scripts work', () => {
    assert.deepEqual(tokenize('शहरी बाढ़'), ['शहरी', 'बाढ़']);
    assert.deepEqual(ids('बाढ़ पूर्वानुमान शहरी'), [3]);
    assert.equal(titleSimilarity('naïve 🎓', 'naïve 🎓'), 1);
});

test('the thresholds in use are the ones the tuning command picks', () => {
    const best = tune();
    assert.deepEqual([COSINE_THRESHOLD, TITLE_THRESHOLD], [best.cosine, best.title]);
});

describe('over HTTP', () => {
    let s, student, teacher, open, secret;
    before(async () => {
        s = await startServer();
        const author = await s.makeUser('student');
        student = await s.makeUser('student');
        teacher = await s.makeUser('teacher');
        open = await s.makeProject(author, { title: 'Solar Powered Sensor Node', visibility: 'public', status: 'approved' });
        secret = await s.makeProject(author, { title: 'Quantum Umbrella Rental Kiosk', visibility: 'private' });
        await s.makeProject(author, { title: 'Bridge Load Study', visibility: 'public' });
    });
    after(async () => { await s.stop(); });
    const similar = (title) => s.request('GET', `/api/projects/similar?title=${encodeURIComponent(title)}`, { as: student });

    test('a public match comes with a link; a private one never shows its title', async () => {
        const shown = await similar('Sensor node powered by solar');
        assert.deepEqual(shown.data.matches.map((m) => [m.id, m.canFork]), [[open.id, true]]);

        const hidden = await similar('umbrella rental kiosk quantum');
        assert.deepEqual(hidden.data, { matches: [], privateMatches: 1 });
        assert.doesNotMatch(hidden.text, /Quantum Umbrella/);
    });

    test('nothing is blocked, and the teacher sees the pair', async () => {
        const created = await s.request('POST', '/api/projects', { as: student, body: { title: 'Quantum Umbrella Rental Kiosk', description: 'An invented duplicate title.' } });
        assert.equal(created.status, 201);
        const { data } = await s.request('GET', '/api/projects/overlaps?branch=CSBS', { as: teacher });
        const pair = data.overlaps.find((o) => o.projectId === created.data.project.id);
        assert.deepEqual(pair.matches.map((m) => m.id), [secret.id]);
        assert.equal((await s.request('GET', '/api/projects/overlaps', { as: student })).status, 403);
    });
});
