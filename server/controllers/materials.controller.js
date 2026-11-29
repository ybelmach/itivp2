const { Op, fn, col } = require('sequelize');
const { Material, User } = require('../models');
const HttpError = require('../utils/HttpError');
const { logSecurityEvent } = require('../utils/logger');
const { MATERIAL_FIELDS } = require('../validators/material.validators');
const storage = require('../utils/storage');

const withOwner = { model: User, as: 'owner', attributes: ['id', 'email'] };

async function findMaterialOr404(id) {
  const material = await Material.findByPk(id, { include: withOwner });
  if (!material) {
    throw HttpError.notFound(`Материал с id=${id} не найден`);
  }
  return material;
}

// GET /api/materials?type=&subject=&search=&ownerId=&sort=&page=&limit=
async function getAll(req, res) {
  const {
    type, subject, search, ownerId, sort, page, limit,
  } = req.validatedQuery;

  const where = {};
  if (type) where.type = type;
  if (ownerId) where.ownerId = ownerId;
  if (subject) where.subject = { [Op.iLike]: subject };
  if (search) {
    const pattern = `%${search}%`;
    where[Op.or] = [
      { title: { [Op.iLike]: pattern } },
      { description: { [Op.iLike]: pattern } },
      { author: { [Op.iLike]: pattern } },
      { tags: { [Op.contains]: [search.toLowerCase()] } },
    ];
  }

  const field = sort.replace('-', '');
  const direction = sort.startsWith('-') ? 'DESC' : 'ASC';

  // Второй ключ сортировки по id делает порядок стабильным между страницами
  const order = [[field, direction], ['id', direction]];

  if (!limit) {
    const materials = await Material.findAll({ where, include: withOwner, order });
    res.status(200).json({ count: materials.length, total: materials.length, data: materials });
    return;
  }

  const { rows, count: total } = await Material.findAndCountAll({
    where, include: withOwner, order, limit, offset: (page - 1) * limit, distinct: true,
  });
  res.status(200).json({
    count: rows.length, total, page, limit, pages: Math.ceil(total / limit), data: rows,
  });
}

// GET /api/materials/stats — количество материалов по типам
async function getStats(req, res) {
  const rows = await Material.findAll({
    attributes: ['type', [fn('COUNT', col('id')), 'count']],
    group: ['type'],
    raw: true,
  });

  const byType = Object.fromEntries(Material.TYPES.map((t) => [t, 0]));
  for (const row of rows) byType[row.type] = Number(row.count);
  const total = Object.values(byType).reduce((sum, n) => sum + n, 0);

  res.status(200).json({ data: { total, byType } });
}

// GET /api/materials/:id
async function getById(req, res) {
  const material = await findMaterialOr404(req.params.id);
  res.status(200).json({ data: material });
}

// POST /api/materials
async function create(req, res) {
  if (req.file && req.body.fileUrl) throw HttpError.badRequest('Выберите файл или ссылку');
  if (!req.file && !req.body.fileUrl) throw HttpError.badRequest('Укажите файл или ссылку');
  let storageKey;
  if (req.file) storageKey = await storage.putFile(req.file);
  // fields — белый список столбцов: даже если в req.body окажется лишнее поле,
  // Sequelize его не запишет (защита от mass assignment)
  let material;
  try {
    material = await Material.create(
      { ...req.body, fileUrl: req.file ? null : req.body.fileUrl, storageKey: storageKey || null, fileName: req.file?.safeName || null, ownerId: req.user.id },
      { fields: [...MATERIAL_FIELDS, 'ownerId', 'storageKey', 'fileName'] },
    );
  } catch (err) {
    await storage.deleteFileBestEffort(storageKey);
    throw err;
  }
  const created = await findMaterialOr404(material.id);
  res.status(201).location(`/api/materials/${material.id}`).json({ data: created });
}

// PUT /api/materials/:id — автор записи, модератор или администратор
async function update(req, res) {
  const material = await findMaterialOr404(req.params.id);

  const isOwner = material.ownerId === req.user.id;
  if (!isOwner && !User.hasRoleAtLeast(req.user.role, 'moderator')) {
    logSecurityEvent('access_denied_not_owner', req, { materialId: material.id, ownerId: material.ownerId });
    throw HttpError.forbidden('Редактировать материал может только его автор, модератор или администратор');
  }

  if (req.file && req.body.fileUrl) throw HttpError.badRequest('Выберите файл или ссылку');
  const oldKey = material.storageKey;
  let newKey;
  if (req.file) newKey = await storage.putFile(req.file);
  const values = { ...req.body };
  if (req.file) Object.assign(values, { fileUrl: null, storageKey: newKey, fileName: req.file.safeName });
  else if (req.body.fileUrl) Object.assign(values, { storageKey: null, fileName: null });
  else if (oldKey) { delete values.fileUrl; }
  else if (!material.fileUrl) throw HttpError.badRequest('Укажите файл или ссылку');
  else values.fileUrl = material.fileUrl;
  const changed = [...MATERIAL_FIELDS, 'storageKey', 'fileName'].filter((f) => Object.hasOwn(values, f) && JSON.stringify(material[f]) !== JSON.stringify(values[f]));
  try { await material.update(values, { fields: [...MATERIAL_FIELDS, 'storageKey', 'fileName'] }); } catch (err) {
    await storage.deleteFileBestEffort(newKey);
    throw err;
  }
  if (oldKey && oldKey !== material.storageKey) await storage.deleteFileBestEffort(oldKey);
  res.locals.audit = { action: 'material.update', details: { ownerId: material.ownerId, changed } };
  res.status(200).json({ data: await findMaterialOr404(material.id) });
}

// DELETE /api/materials/:id — только администратор (проверяется в маршруте)
async function remove(req, res) {
  const material = await findMaterialOr404(req.params.id);
  await material.destroy();
  await storage.deleteFileBestEffort(material.storageKey);
  res.locals.audit = { action: 'material.delete', details: { title: material.title, ownerId: material.ownerId } };
  res.status(204).end();
}

async function download(req, res, next) {
  const material = await findMaterialOr404(req.params.id);
  if (!material.storageKey) throw HttpError.notFound('Файл для этого материала не загружен');
  const object = await storage.getFile(material.storageKey);
  res.setHeader('Content-Type', 'application/octet-stream');
  res.setHeader('Content-Disposition', `attachment; filename="${material.fileName || 'material'}"`);
  if (object.ContentLength !== undefined && object.ContentLength !== null) res.setHeader('Content-Length', String(object.ContentLength));
  object.Body.on('error', next);
  object.Body.pipe(res);
}

module.exports = { getAll, getStats, getById, create, update, remove, download };
