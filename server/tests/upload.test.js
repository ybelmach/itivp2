const { app, request, sequelize, resetDb, login, materialPayload } = require('./helpers');
const { S3Client, HeadBucketCommand, HeadObjectCommand } = require('@aws-sdk/client-s3');

const integration = process.env.S3_ENDPOINT ? describe : describe.skip;
const pdf = Buffer.from('%PDF-1.4\nStudyShare test\n%%EOF');

integration('загрузка в S3-совместимое хранилище', () => {
  let tokens;
  const s3 = new S3Client({
    endpoint: process.env.S3_ENDPOINT,
    region: 'us-east-1', forcePathStyle: true,
    credentials: { accessKeyId: process.env.S3_ACCESS_KEY, secretAccessKey: process.env.S3_SECRET_KEY },
  });

  beforeAll(async () => {
    await resetDb();
    tokens = { user: await login('user@test.io'), user2: await login('user2@test.io'), admin: await login('admin@test.io') };
    // Первый запрос может совпасть со стартом контейнера RustFS.
    for (let attempt = 0; attempt < 30; attempt += 1) {
      try { await fetch(`${process.env.S3_ENDPOINT}/health`); break; } catch (error) {
        if (attempt === 29) throw error;
        await new Promise((resolve) => { setTimeout(resolve, 1000); });
      }
    }
  }, 40000);
  afterAll(async () => { s3.destroy(); await sequelize.close(); });

  const auth = (role) => ({ Authorization: `Bearer ${tokens[role]}` });
  const post = () => request(app).post('/api/materials');
  const data = () => JSON.stringify({ ...materialPayload(), fileUrl: null });

  test('создание, скачивание, права на редактирование и удаление объекта', async () => {
    expect((await post().field('data', data()).attach('file', pdf, 'lecture.pdf')).status).toBe(401);
    const created = await post().set(auth('user')).field('data', data()).attach('file', pdf, 'lecture.pdf');
    expect(created.status).toBe(201);
    const { id, storageKey, fileUrl } = created.body.data;
    expect(storageKey).toMatch(/^materials\//);
    expect(fileUrl).toBeNull();
    await s3.send(new HeadBucketCommand({ Bucket: process.env.S3_BUCKET }));
    const download = await request(app).get(`/api/materials/${id}/file`);
    expect(download.status).toBe(200);
    expect(download.body.equals(pdf)).toBe(true);
    expect(download.headers['content-disposition']).toMatch(/^attachment/);
    const denied = await request(app).put(`/api/materials/${id}`).set(auth('user2')).field('data', data()).attach('file', pdf, 'other.pdf');
    expect(denied.status).toBe(403);
    const unchanged = await request(app).put(`/api/materials/${id}`).set(auth('user')).send({ ...materialPayload(), fileUrl: null });
    expect(unchanged.status).toBe(200);
    expect(unchanged.body.data.storageKey).toBe(storageKey);
    expect((await request(app).delete(`/api/materials/${id}`).set(auth('admin'))).status).toBe(204);
    await expect(s3.send(new HeadObjectCommand({ Bucket: process.env.S3_BUCKET, Key: storageKey }))).rejects.toBeDefined();
  });

  test('проверка типа и размера файла', async () => {
    const invalid = await post().set(auth('user')).field('data', data()).attach('file', Buffer.from('no'), 'bad.pdf');
    expect(invalid.status).toBe(400);
    const tooLarge = await post().set(auth('user')).field('data', data()).attach('file', Buffer.alloc(15 * 1024 * 1024 + 1), 'big.pdf');
    expect(tooLarge.status).toBe(413);
  });

  test('замена файла внешней ссылкой удаляет старый объект', async () => {
    const created = await post().set(auth('user')).field('data', data()).attach('file', pdf, 'lecture.pdf');
    expect(created.status).toBe(201);
    const { id, storageKey } = created.body.data;
    const updated = await request(app).put(`/api/materials/${id}`).set(auth('user')).send(materialPayload());
    expect(updated.status).toBe(200);
    expect(updated.body.data.storageKey).toBeNull();
    expect(updated.body.data.fileUrl).toBe('https://example.com/test.pdf');
    await expect(s3.send(new HeadObjectCommand({ Bucket: process.env.S3_BUCKET, Key: storageKey }))).rejects.toBeDefined();
    expect((await request(app).get(`/api/materials/${id}/file`)).status).toBe(404);
  });
});
