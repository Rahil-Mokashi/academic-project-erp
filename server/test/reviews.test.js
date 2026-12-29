const { test, before, after, describe } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('./helpers/server');
const { starsFromRubric } = require('../../shared/scoring.js');

test('ten-point rubric averages become five stars', () => {
    assert.equal(starsFromRubric({ innovation: 8, feasibility: 7, hireability: 8 }), 4);
    assert.equal(starsFromRubric({ a: 10 }), 5);
    assert.equal(starsFromRubric({ a: 5, b: 4 }), 2);
    assert.equal(starsFromRubric({ a: 0 }), 1); // the lowest rating is one star
    assert.equal(starsFromRubric({}), null);
    assert.equal(starsFromRubric(undefined), null);
});

describe('reviews and announcements reach the student', () => {
    let s, student, otherBranch, teacher, expert, project;
    before(async () => {
        s = await startServer();
        student = await s.makeUser('student', { username: 'Demo Reviewed' });
        otherBranch = await s.makeUser('student', { branch: 'IT', username: 'Demo Unreviewed' });
        teacher = await s.makeUser('teacher');
        expert = await s.makeUser('expert');
        project = await s.makeProject(student, { visibility: 'public', stars: 0 });
        await s.makeProject(otherBranch, { visibility: 'public', stars: 6 });
    });
    after(async () => { await s.stop(); });

    test('a rubric and comment are saved as one review', async () => {
        const rubricScores = { innovation: 8, feasibility: 7, hireability: 8 };
        const saved = await s.request('POST', '/api/feedback', { as: teacher, body: { projectId: project.id, comment: 'Clear problem statement.', rubricScores } });
        assert.equal(saved.status, 201);
        assert.equal(saved.data.feedback.rating, 4);

        const seen = await s.request('GET', `/api/feedback/project/${project.id}`, { as: student });
        assert.deepEqual(seen.data.feedback[0].rubricScores, rubricScores);
        assert.equal(seen.data.feedback[0].comment, 'Clear problem statement.');
        const inbox = await s.request('GET', '/api/notifications', { as: student });
        assert.match(inbox.text, /rating of 4\/5/);
    });

    test('a review without any score is refused', async () => {
        const res = await s.request('POST', '/api/feedback', { as: teacher, body: { projectId: project.id, comment: 'Only words.' } });
        assert.equal(res.status, 400);
    });

    test('reviewed students rank above unreviewed ones, whatever their phase count', async () => {
        const { data } = await s.request('GET', '/api/analytics/top-students', { as: expert });
        assert.deepEqual(data.students.map((x) => [x.studentName, x.averageRating, x.reviewCount]), [
            ['Demo Reviewed', 4, 1],
            ['Demo Unreviewed', null, 0],
        ]);
    });

    test('an announcement is stored, shown to its branch only, and notified', async () => {
        const body = { title: 'Review week', content: 'Bring your phase 2 report.', branch: 'CSBS' };
        assert.equal((await s.request('POST', '/api/announcements', { as: student, body })).status, 403);
        assert.equal((await s.request('POST', '/api/announcements', { as: teacher, body })).status, 201);

        const mine = await s.request('GET', '/api/announcements', { as: student });
        assert.equal(mine.data.announcements[0].title, 'Review week');
        const theirs = await s.request('GET', '/api/announcements?branch=CSBS', { as: otherBranch });
        assert.equal(theirs.data.announcements.length, 0);
        const inbox = await s.request('GET', '/api/notifications', { as: student });
        assert.match(inbox.text, /Review week/);
    });
});
