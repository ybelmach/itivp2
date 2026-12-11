const express = require('express');

const controller = require('../controllers/materials.controller');
const favorites = require('../controllers/favorites.controller');
const validate = require('../middleware/validate');
const { authenticate, roleGuard } = require('../middleware/auth');
const { idParamSchema, materialBodySchema, listQuerySchema } = require('../validators/material.validators');
const { parseMaterialUpload } = require('../middleware/materialUpload');

const router = express.Router();

router.get('/', validate(listQuerySchema, 'query'), controller.getAll);
router.get('/stats', controller.getStats);
router.get('/:id/file', validate(idParamSchema, 'params'), controller.download);
router.get('/:id', validate(idParamSchema, 'params'), controller.getById);

router.post('/', authenticate, roleGuard('user'), parseMaterialUpload, validate(materialBodySchema), controller.create);
router.put('/:id', authenticate, validate(idParamSchema, 'params'), parseMaterialUpload, validate(materialBodySchema), controller.update);
router.delete('/:id', authenticate, roleGuard('admin'), validate(idParamSchema, 'params'), controller.remove);

router.put('/:id/favorite', authenticate, validate(idParamSchema, 'params'), favorites.add);
router.delete('/:id/favorite', authenticate, validate(idParamSchema, 'params'), favorites.remove);

module.exports = router;
