const { User, Material, AuditLog } = require('../models');
const HttpError = require('../utils/HttpError');
const { createUser, toPublic } = require('./auth.controller');
const { deleteFileBestEffort } = require('../utils/storage');

async function findUserOr404(id) {
  const user = await User.findByPk(id);
  if (!user) {
    throw HttpError.notFound(`Пользователь с id=${id} не найден`);
  }
  return user;
}

async function getAll(req, res) {
  const users = await User.findAll({ order: [['id', 'ASC']] });
  res.status(200).json({ count: users.length, data: users.map(toPublic) });
}

async function create(req, res) {
  const user = await createUser(req.body);
  res.locals.audit = { action: 'user.create', targetId: user.id, details: { email: user.email } };
  res.status(201).json({ data: toPublic(user) });
}

async function changeRole(req, res) {
  const user = await findUserOr404(req.params.id);
  if (user.id === req.user.id) {
    throw HttpError.badRequest('Нельзя изменить собственную роль');
  }

  const from = user.role;
  await user.update({ role: req.body.role }, { fields: ['role'] });
  res.locals.audit = { action: 'user.changeRole', details: { email: user.email, from, to: user.role } };
  res.status(200).json({ data: toPublic(user) });
}

async function remove(req, res) {
  const user = await findUserOr404(req.params.id);
  if (user.id === req.user.id) {
    throw HttpError.badRequest('Нельзя удалить собственную учётную запись');
  }

  const owned = await Material.findAll({ where: { ownerId: user.id }, attributes: ['storageKey'] });
  const materials = owned.length;
  await user.destroy();
  await Promise.all(owned.map((material) => deleteFileBestEffort(material.storageKey)));
  res.locals.audit = { action: 'user.delete', details: { email: user.email, role: user.role, materials } };
  res.status(204).end();
}

async function getAuditLog(req, res) {
  const entries = await AuditLog.findAll({ order: [['id', 'DESC']], limit: 100 });
  res.status(200).json({ count: entries.length, data: entries });
}

module.exports = { getAll, create, changeRole, remove, getAuditLog };
