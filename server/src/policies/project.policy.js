/**
 * Who may see or change a project. Every route that touches a project goes
 * through this file, so the rules exist in one place.
 *
 *              see                                      change / delete
 *   student    public, own, accepted-member projects,   own projects only
 *              and department projects of own branch
 *   teacher    everything                               yes (any branch: the app
 *   admin      everything                               lets staff switch branch)
 *   expert     public projects only                     never
 *
 * An approved project that its owner keeps private stays private: approval is a
 * teacher's decision about quality, visibility is the student's decision, so
 * staff may edit a project but not change who sees it.
 */
const { eq, and, or, sql } = require('drizzle-orm');
const { projects } = require('../db/schema');

const isStaff = (user) => user.role === 'teacher' || user.role === 'admin';

/** SQL condition: the user owns the project or accepted an invitation to it. */
function belongsTo(userId) {
    return or(
        eq(projects.studentId, userId),
        sql`EXISTS (SELECT 1 FROM project_members pm
            WHERE pm.project_id = ${projects.id} AND pm.user_id = ${userId} AND pm.status = 'accepted')`,
    );
}

/** SQL condition limiting a query to what the user may see; undefined means no limit. */
function visibleTo(user) {
    if (isStaff(user)) return undefined;
    if (user.role !== 'student') return eq(projects.visibility, 'public');
    return or(
        eq(projects.visibility, 'public'),
        belongsTo(user.id),
        and(
            eq(projects.visibility, 'department'),
            sql`EXISTS (SELECT 1 FROM users me JOIN users owner ON owner.branch = me.branch
                WHERE me.id = ${user.id} AND owner.id = ${projects.studentId})`,
        ),
    );
}

/** The project if the user may see it, otherwise null. Callers answer 404 either way. */
async function findVisibleProject(db, user, projectId) {
    const [project] = await db.select().from(projects)
        .where(and(eq(projects.id, projectId), visibleTo(user))).limit(1);
    return project || null;
}

/** True for the owner and accepted members. */
async function isOnTeam(db, user, projectId) {
    const [row] = await db.select({ id: projects.id }).from(projects)
        .where(and(eq(projects.id, projectId), belongsTo(user.id))).limit(1);
    return Boolean(row);
}

const canEditProject = (user, project) =>
    isStaff(user) || (user.role === 'student' && project.studentId === user.id);

/** Analytics and reports about one student: that student, teachers and admins. */
const canViewStudentRecords = (user, studentId) => isStaff(user) || user.id === studentId;

/** Industry experts are outside the college: they see students' names, not email or PRN. */
function withoutContact(viewer, person) {
    if (isStaff(viewer)) return person;
    const { email, prn, ...rest } = person;
    return rest;
}

module.exports = {
    withoutContact,
    isStaff,
    belongsTo,
    visibleTo,
    findVisibleProject,
    isOnTeam,
    canEditProject,
    canViewStudentRecords,
};
