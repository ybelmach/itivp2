const { app, request, sequelize, resetDb, login, createMaterial } = require('./helpers');
const { User, Material } = require('../models');

let accounts;
let adminToken;
let moderatorToken;
let userToken;
beforeAll(async () => {
  accounts = await resetDb();
  adminToken = await login('admin@test.io');
  moderatorToken = await login('moderator@test.io');
  userToken = await login('user@test.io');
});
afterAll(() => sequelize.close());
const auth = (token) => ({ Authorization: `Bearer ${token}` });

test('роли: модератор видит пользователей, менять роль может только администратор', async () => {
  expect((await request(app).get('/api/users').set(auth(userToken))).status).toBe(403);
  expect((await request(app).get('/api/users').set(auth(moderatorToken))).status).toBe(200);
  const path = `/api/users/${accounts.user2.id}/role`;
  expect((await request(app).patch(path).set(auth(moderatorToken)).send({ role: 'moderator' })).status).toBe(403);
  expect((await request(app).patch(path).set(auth(adminToken)).send({ role: 'moderator' })).status).toBe(200);
  expect((await User.findByPk(accounts.user2.id)).role).toBe('moderator');
  expect((await request(app).patch(`/api/users/${accounts.admin.id}/role`).set(auth(adminToken)).send({ role: 'user' })).status).toBe(400);
});

test('удаление пользователя доступно администратору и удаляет его материалы', async () => {
  const material = await createMaterial(accounts.user2.id);
  const path = `/api/users/${accounts.user2.id}`;
  expect((await request(app).delete(path).set(auth(moderatorToken))).status).toBe(403);
  expect((await request(app).delete(path).set(auth(adminToken))).status).toBe(204);
  expect(await User.findByPk(accounts.user2.id)).toBeNull();
  expect(await Material.findByPk(material.id)).toBeNull();
  expect((await request(app).delete(`/api/users/${accounts.admin.id}`).set(auth(adminToken))).status).toBe(400);
});

test('администратор создаёт пользователя отдельно от самостоятельной регистрации', async () => {
  const payload = { email: 'managed@test.io', password: 'Password123!', role: 'admin' };
  const create = (token, body = payload) => request(app).post('/api/users').set(auth(token)).send(body);
  expect((await create(moderatorToken)).status).toBe(403);
  expect((await create(adminToken, { email: payload.email, password: 'short' })).status).toBe(400);
  const created = await create(adminToken);
  expect(created.status).toBe(201);
  expect(created.body.data).toMatchObject({ email: payload.email, role: 'user' });
  expect(created.body.data).not.toHaveProperty('passwordHash');
  expect((await create(adminToken)).status).toBe(409);
  expect(await login(payload.email)).toEqual(expect.any(String));
});

test('заметка в избранном обновляется только владельцем записи', async () => {
  const material = await createMaterial(accounts.user.id);
  const favoritePath = `/api/materials/${material.id}/favorite`;
  const notePath = `/api/favorites/${material.id}`;
  expect((await request(app).patch(notePath).set(auth(userToken)).send({ note: 'План' })).status).toBe(404);
  expect((await request(app).put(favoritePath).set(auth(userToken))).status).toBe(204);
  expect((await request(app).patch(notePath).set(auth(adminToken)).send({ note: 'Чужая заметка' })).status).toBe(404);
  expect((await request(app).patch(notePath).set(auth(userToken)).send({ note: 'Я'.repeat(501) })).status).toBe(400);
  for (const note of ['Повторить главу 2', '']) {
    expect((await request(app).patch(notePath).set(auth(userToken)).send({ note })).status).toBe(204);
    expect((await request(app).put(favoritePath).set(auth(userToken))).status).toBe(204);
    const list = await request(app).get('/api/favorites').set(auth(userToken));
    expect(list.body.data).toContainEqual(expect.objectContaining({ id: material.id, favoriteNote: note }));
  }
  expect((await request(app).delete(favoritePath).set(auth(userToken))).status).toBe(204);
  expect((await request(app).patch(notePath).set(auth(userToken)).send({ note: 'План' })).status).toBe(404);
});
