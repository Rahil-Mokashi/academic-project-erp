const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('./helpers/server');

let s;
before(async () => { s = await startServer(); });
after(async () => { await s.stop(); });

test('reading projects is not limited by the write limit; writing is', async () => {
    const student = await s.makeUser();
    for (let i = 0; i < 40; i += 1) {
        assert.equal((await s.request('GET', '/api/projects', { as: student })).status, 200);
    }
    let last;
    for (let i = 0; i < 31; i += 1) {
        last = await s.request('PATCH', '/api/projects/999999', { as: student, body: { title: 'Nothing here' } });
    }
    assert.equal(last.status, 429);

    const classmate = await s.makeUser(); // same address, own allowance
    const res = await s.request('PATCH', '/api/projects/999999', { as: classmate, body: { title: 'Nothing here' } });
    assert.equal(res.status, 404);
});

test('failed sign-ins are limited, successful ones are not', async () => {
    const student = await s.makeUser();
    const login = (password) => s.request('POST', '/api/auth/login', { body: { email: student.email, password } });
    for (let i = 0; i < 12; i += 1) assert.equal((await login(s.PASSWORD)).status, 200);
    for (let i = 0; i < 10; i += 1) assert.equal((await login('wrong')).status, 400);
    assert.equal((await login('wrong')).status, 429);
});
