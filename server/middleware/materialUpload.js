const multer = require('multer');
const path = require('path');
const HttpError = require('../utils/HttpError');

const MAX_FILE_SIZE = 15 * 1024 * 1024;
const allowed = new Set(['.pdf', '.docx', '.pptx', '.epub']);
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_FILE_SIZE, files: 1, fields: 1 } }).single('file');

function parseMaterialUpload(req, res, next) {
  if (!req.is('multipart/form-data')) return next();
  return upload(req, res, (err) => {
    if (err) return next(new HttpError(err.code === 'LIMIT_FILE_SIZE' ? 413 : 400, err.code === 'LIMIT_FILE_SIZE' ? 'Максимальный размер файла — 15 МБ' : 'Некорректный файл или форма'));
    try {
      req.body = JSON.parse(req.body.data || '{}');
      if (!req.body || Array.isArray(req.body) || typeof req.body !== 'object') throw new Error('bad body');
    } catch {
      return next(HttpError.badRequest('Некорректные данные формы'));
    }
    if (req.file) {
      const ext = path.extname(req.file.originalname).toLowerCase();
      const buffer = req.file.buffer;
      const pdf = buffer.subarray(0, 5).toString() === '%PDF-';
      const zip = buffer.length >= 4 && buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04;
      if (!allowed.has(ext) || (ext === '.pdf' ? !pdf : !zip)) {
        return next(HttpError.badRequest('Допускаются файлы PDF, DOCX, PPTX и EPUB'));
      }
      req.file.safeName = `material${ext}`;
    }
    return next();
  });
}

module.exports = { parseMaterialUpload, MAX_FILE_SIZE };
