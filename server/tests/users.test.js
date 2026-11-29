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
