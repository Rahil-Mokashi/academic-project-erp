// Starts the real Express app on a free port against in-memory Postgres.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-only-access-secret';
process.env.JWT_REFRESH_SECRET = 'test-only-refresh-secret';

const bcrypt = require('bcryptjs');
const { createEmbeddedDb } = require('../../src/config/embeddedDb');
const { useDatabase } = require('../../src/config/db');
const schema = require('../../src/db/schema');
const { generateAccessToken } = require('../../src/middleware/auth.middleware');

const PASSWORD = 'DemoPass123';
let counter = 0;

async function startServer() {
    if (!process.env.TEST_LOGS) {
        const logger = require('../../src/utils/logger');
        for (const key of Object.keys(logger)) logger[key] = () => {};
    }
    const { db, close } = await createEmbeddedDb();
    useDatabase(db);
    const app = require('../../src/app');
    const server = await new Promise((resolve) => {
        const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    const base = `http://127.0.0.1:${server.address().port}`;
    const passwordHash = await bcrypt.hash(PASSWORD, 4);

    /** request('GET', '/api/projects', { as: user, body }) -> { status, data, headers } */
    async function request(method, path, { as, body, headers = {} } = {}) {
        const isForm = body instanceof FormData;
        const res = await fetch(base + path, {
            method,
            headers: {
                ...(body && !isForm ? { 'Content-Type': 'application/json' } : {}),
                ...(as ? { Authorization: `Bearer ${as.token}` } : {}),
                ...headers,
            },
            body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
        });
        const text = await res.text();
        let data = text;
        try { data = JSON.parse(text); } catch { /* not JSON */ }
        return { status: res.status, data, text, headers: res.headers };
    }

    async function makeUser(role = 'student', overrides = {}) {
        counter += 1;
        const [user] = await db.insert(schema.users).values({
            username: `Demo ${role} ${counter}`,
            email: `demo.${role}.${counter}@example.com`,
            passwordHash,
            role,
            branch: 'CSBS',
            ...overrides,
        }).returning();
        user.token = generateAccessToken({ id: user.id, email: user.email, role: user.role });
        return user;
    }

    async function makeProject(owner, overrides = {}) {
        counter += 1;
        const [project] = await db.insert(schema.projects).values({
            uniqueProjectId: `TEST-${counter}`,
            title: `Fictional project ${counter}`,
            description: 'A fictional project used only by the tests.',
            studentId: owner.id,
            visibility: 'private',
            ...overrides,
        }).returning();
        await db.insert(schema.projectMembers).values({ projectId: project.id, userId: owner.id, roleInGroup: 'leader' });
        const phases = await db.insert(schema.projectPhases).values(
            [1, 2, 3, 4, 5, 6].map((n) => ({ projectId: project.id, phaseNumber: n, phaseName: `Phase ${n}` })),
        ).returning();
        return { ...project, phases };
    }

    async function addMember(project, user, status = 'accepted') {
        const [row] = await db.insert(schema.projectMembers)
            .values({ projectId: project.id, userId: user.id, status }).returning();
        return row;
    }

    async function stop() {
        server.closeAllConnections();
        await new Promise((resolve) => server.close(resolve));
        await close();
    }

    return { base, db, schema, request, makeUser, makeProject, addMember, stop, PASSWORD };
}

module.exports = { startServer };
