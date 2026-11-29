const crypto = require('crypto');
const { S3Client, HeadBucketCommand, CreateBucketCommand, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } = require('@aws-sdk/client-s3');
const { logger } = require('./logger');

const bucket = process.env.S3_BUCKET || 'study-materials';
let client;
let bucketReady;

function getClient() {
  if (!process.env.S3_ENDPOINT || !process.env.S3_ACCESS_KEY || !process.env.S3_SECRET_KEY) {
    const err = new Error('Хранилище файлов не настроено');
    err.status = 503;
    throw err;
  }
  if (!client) client = new S3Client({
    endpoint: process.env.S3_ENDPOINT,
    region: process.env.S3_REGION || 'us-east-1',
    forcePathStyle: true,
    credentials: { accessKeyId: process.env.S3_ACCESS_KEY, secretAccessKey: process.env.S3_SECRET_KEY },
  });
  return client;
}

async function ensureBucket() {
  if (!bucketReady) bucketReady = (async () => {
    const s3 = getClient();
    try {
      await s3.send(new HeadBucketCommand({ Bucket: bucket }));
    } catch (err) {
      if (err.$metadata?.httpStatusCode !== 404 && err.name !== 'NotFound') throw err;
      try { await s3.send(new CreateBucketCommand({ Bucket: bucket })); } catch (createError) {
        if (!['BucketAlreadyOwnedByYou', 'BucketAlreadyExists'].includes(createError.name)) throw createError;
      }
    }
  })().catch((err) => { bucketReady = undefined; throw err; });
  return bucketReady;
}

async function putFile(file) {
  await ensureBucket();
  const key = `materials/${crypto.randomUUID()}`;
  await getClient().send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: file.buffer, ContentType: 'application/octet-stream' }));
  return key;
}

async function getFile(key) {
  return getClient().send(new GetObjectCommand({ Bucket: bucket, Key: key }));
}

async function deleteFile(key) {
  if (key) await getClient().send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
}

async function deleteFileBestEffort(key) {
  if (!key) return;
  try { await deleteFile(key); } catch (error) { logger.error('storage_cleanup_failed', { key, error }); }
}

module.exports = { putFile, getFile, deleteFileBestEffort };
