const express = require('express');

const controller = require('../controllers/materials.controller');
const favorites = require('../controllers/favorites.controller');
const validate = require('../middleware/validate');
const { authenticate, roleGuard } = require('../middleware/auth');
const { idParamSchema, materialBodySchema, listQuerySchema } = require('../validators/material.validators');
const { parseMaterialUpload } = require('../middleware/materialUpload');

const router = express.Router();

// Чтение доступно всем
router.get('/', validate(listQuerySchema, 'query'), controller.getAll);
router.get('/stats', controller.getStats);
router.get('/:id/file', validate(idParamSchema, 'params'), controller.download);
router.get('/:id', validate(idParamSchema, 'params'), controller.getById);

// Создание — user и выше, редактирование — автор, модератор или админ (проверяется в контроллере), удаление — админ
router.post('/', authenticate, roleGuard('user'), parseMaterialUpload, validate(materialBodySchema), controller.create);
router.put('/:id', authenticate, validate(idParamSchema, 'params'), parseMaterialUpload, validate(materialBodySchema), controller.update);
router.delete('/:id', authenticate, roleGuard('admin'), validate(idParamSchema, 'params'), controller.remove);

// Избранное — любой вошедший пользователь
router.put('/:id/favorite', authenticate, validate(idParamSchema, 'params'), favorites.add);
router.delete('/:id/favorite', authenticate, validate(idParamSchema, 'params'), favorites.remove);

module.exports = router;
