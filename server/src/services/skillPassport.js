/**
 * Skill Passport: why each skill is listed, traced back to reviewed work.
 *
 *   claimed   on the student's profile, or tagged on work with no finished phase
 *   built     tagged on a project with at least one completed phase
 *   reviewed  such a project also has a rubric review
 *
 * There is deliberately no percentage and no level. A review scores a project,
 * not a person's skill, and the page says so instead of hiding it.
 * Pure function: no database, no request, easy to test.
 */
const RANK = { claimed: 0, built: 1, reviewed: 2 };

const average = (values) => Math.round((values.reduce((sum, v) => sum + v, 0) / values.length) * 10) / 10;

const isRubricReview = (review) => Object.values(review.rubricScores || {}).some(Number.isFinite);

function stateOf(evidence) {
    if (evidence.some((e) => e.completedPhases > 0 && e.reviews.length > 0)) return 'reviewed';
    if (evidence.some((e) => e.completedPhases > 0)) return 'built';
    return 'claimed';
}

function nextStepFor(state, evidence) {
    if (state === 'reviewed') return null;
    if (state === 'built') return 'Ask your mentor for a rubric review of the project.';
    return evidence.length > 0
        ? 'Complete the first phase of the project.'
        : 'Tag this skill on a project where you use it.';
}

/**
 * @param {string[]} claimedSkills skills from the profile
 * @param {Array} projects { id, title, domainTags, teamSize,
 *     phases: [{ phaseName, completed }],
 *     reviews: [{ reviewerRole, rubricScores, createdAt }] }
 */
function buildPassport({ claimedSkills = [], projects = [] }) {
    const skills = new Map(); // lower-cased name -> { name, evidence }
    const entry = (name) => {
        const key = name.trim().toLowerCase();
        if (!skills.has(key)) skills.set(key, { name: name.trim(), evidence: [] });
        return skills.get(key);
    };

    for (const skill of claimedSkills) if (skill?.trim()) entry(skill);

    for (const project of projects) {
        const evidence = {
            projectId: project.id,
            title: project.title,
            completedPhases: project.phases.filter((p) => p.completed).length,
            totalPhases: project.phases.length,
            teamSize: project.teamSize || 1,
            reviews: (project.reviews || []).filter(isRubricReview).map((review) => {
                const scores = Object.values(review.rubricScores).filter(Number.isFinite);
                return {
                    reviewerRole: review.reviewerRole,
                    averageScore: average(scores),
                    criteria: scores.length,
                    date: review.createdAt,
                };
            }),
        };
        const seen = new Set();
        for (const tag of Array.isArray(project.domainTags) ? project.domainTags : []) {
            const key = String(tag).trim().toLowerCase();
            if (!key || seen.has(key)) continue;
            seen.add(key);
            entry(String(tag)).evidence.push(evidence);
        }
    }

    return [...skills.values()]
        .map(({ name, evidence }) => {
            const state = stateOf(evidence);
            return { name, state, evidence, nextStep: nextStepFor(state, evidence) };
        })
        .sort((a, b) => RANK[b.state] - RANK[a.state] || a.name.localeCompare(b.name));
}

module.exports = { buildPassport };
