const express = require('express');
const Joi = require('joi');
const validate = require('../middleware/validate');
const { idParamSchema } = require('../validators/material.validators');

const controller = require('../controllers/favorites.controller');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticate, controller.getAll);

const noteSchema = Joi.object({ note: Joi.string().trim().max(500).allow('').required() }).required();
router.patch('/:id', authenticate, validate(idParamSchema, 'params'), validate(noteSchema), controller.update);

module.exports = router;
