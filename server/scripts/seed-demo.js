/**
 * Extra fictional accounts and records on top of the seeded sheet, so every
 * role in demo mode has something to look at. Everybody here is invented.
 */
const bcrypt = require('bcryptjs');
const { and, eq, asc } = require('drizzle-orm');
const { users, projects, projectPhases, feedback, announcements } = require('../src/db/schema');

const { starsFromRubric } = require('../../shared/scoring.js');

const DEMO_PASSWORD = 'Password@123';

// Short descriptions for the seeded titles, in place of the sheet's placeholder text.
const DESCRIPTIONS = {
    'Smart Attendance System using Face Recognition': 'Marks classroom attendance from a camera using face recognition, and flags faces it is unsure about for the teacher to confirm.',
    'IoT Based Water Quality Monitoring': 'Low-cost sensors measure pH, turbidity and temperature in campus water tanks and raise an alert when a reading leaves the safe range.',
    'AI Assistant for Student Queries': 'Answers common questions about exams, fees and forms from the college handbook, and hands over to the office when it does not know.',
    'Supply Chain Tracking on Blockchain': 'Records every hand-over of a shipment on a small private blockchain, so a buyer can check where goods came from.',
    'Campus Event Management Web Portal': 'One place for clubs to publish events, take registrations and issue entry passes, with a calendar that shows clashes.',
};

const ACCOUNTS = [
    { username: 'Demo Admin', email: 'admin@example.com', role: 'admin', branch: 'CSBS' },
    { username: 'Demo Expert', email: 'expert@example.com', role: 'expert', branch: null },
    { username: 'Prof. Demo Newcomer', email: 'newteacher@example.com', role: 'teacher', branch: 'CSBS', status: 'pending' },
];

async function seedDemo(db) {
    const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
    await db.insert(users).values(ACCOUNTS.map((account) => ({ ...account, passwordHash })));

    // The sheet marks every project approved and public. Vary that, so queues,
    // privacy and "needs revision" can be seen.
    const all = await db.select().from(projects).orderBy(asc(projects.id));
    const change = (index, values) => all[index] && db.update(projects).set(values).where(eq(projects.id, all[index].id));
    await change(1, { status: 'under_review' });
    await change(2, { status: 'needs_revision' });
    await change(4, { status: 'pending', visibility: 'private' });
    await change(9, { title: 'Water Quality Monitoring with IoT Sensors', description: 'Sensors in overhead tanks report pH and turbidity every hour.', domainTags: ['IoT', 'Embedded Systems'], status: 'pending', visibility: 'private' });

    // Give finished phases believable dates, three weeks apart, instead of "today".
    const day = 24 * 60 * 60 * 1000;
    for (const project of all) {
        if (DESCRIPTIONS[project.title]) {
            await db.update(projects).set({ description: DESCRIPTIONS[project.title] }).where(eq(projects.id, project.id));
        }
        for (let phase = 1; phase <= project.stars; phase += 1) {
            await db.update(projectPhases)
                .set({ completedAt: new Date(Date.now() - (project.stars - phase + 1) * 21 * day), description: '' })
                .where(and(eq(projectPhases.projectId, project.id), eq(projectPhases.phaseNumber, phase)));
        }
    }

    // Two reviewed projects, so reviewed and unreviewed work can be compared.
    const byEmail = async (email) => (await db.select().from(users).where(eq(users.email, email)))[0];
    const expert = await byEmail('expert@example.com');
    const review = (project, reviewerId, rubricScores, comment, daysAgo) => ({
        projectId: project.id,
        reviewerId,
        rubricScores,
        rating: starsFromRubric(rubricScores),
        comment,
        createdAt: new Date(Date.now() - daysAgo * day),
    });
    await db.insert(feedback).values([
        review(all[3], all[3].mentorId, { technical: 8, innovation: 7, documentation: 9, presentation: 8, completion: 9 }, 'The audit trail is explained well. Add a section on what happens when a node goes offline.', 12),
        review(all[3], expert.id, { innovation: 7, feasibility: 6, hireability: 8 }, 'I would like to see the cost per tracked item before a pilot.', 5),
        review(all[0], all[0].mentorId, { technical: 7, innovation: 6, documentation: 5, presentation: 7, completion: 5 }, 'Good progress. Report accuracy for each lighting condition, not one overall figure.', 9),
    ]);

    const [teacher] = await db.select().from(users).where(and(eq(users.role, 'teacher'), eq(users.email, 'demoguidea@example.com')));
    await db.insert(announcements).values({
        authorId: teacher.id,
        branch: 'CSBS',
        title: 'Phase 3 reviews next week',
        content: 'Upload your prototype notes by Friday so your mentor can read them before the review.',
        createdAt: new Date(Date.now() - 2 * day),
    });
    await db.update(users).set({ skills: ['Python', 'React', 'AI/ML'] }).where(eq(users.prn, 'RBT24DEMO001'));
    return all;
}

module.exports = { seedDemo, DEMO_PASSWORD };
