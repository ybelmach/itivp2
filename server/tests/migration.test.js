const { sequelize, User, Material, Favorite } = require('../models');

afterAll(() => sequelize.close());

test('обновление схемы сохраняет материалы со старыми ссылками', async () => {
  await sequelize.sync({ force: true });
  const query = sequelize.getQueryInterface();
  await query.removeColumn('materials', 'storageKey');
  await query.removeColumn('materials', 'fileName');
  await query.changeColumn('materials', 'fileUrl', { type: require('sequelize').DataTypes.STRING(2048), allowNull: false });
  const owner = await User.create({ email: 'migration@test.io', passwordHash: 'test' });
  await sequelize.query(
    'INSERT INTO materials (title, type, subject, author, description, "fileUrl", tags, "ownerId", "createdAt", "updatedAt") VALUES (:title, :type, :subject, :author, :description, :url, ARRAY[]::VARCHAR[], :owner, NOW(), NOW())',
    { replacements: { title: 'Старая запись', type: 'book', subject: 'Тест', author: 'Тест', description: '', url: 'https://example.com/book.pdf', owner: owner.id } },
  );
  const legacyMaterial = await Material.findOne({
    where: { title: 'Старая запись' }, attributes: ['id'],
  });
  await Favorite.create({ userId: owner.id, materialId: legacyMaterial.id });
  await query.removeColumn('favorites', 'note');
  await sequelize.sync({ alter: true });
  const favorite = await Favorite.findOne({ where: { userId: owner.id, materialId: legacyMaterial.id } });
  expect(favorite.note).toBe('');
  const material = await Material.findOne({ where: { title: 'Старая запись' } });
  expect(material.fileUrl).toBe('https://example.com/book.pdf');
  expect(material.storageKey).toBeNull();
  await material.update({ fileUrl: null, storageKey: 'materials/test', fileName: 'material.pdf' });
  expect((await material.reload()).storageKey).toBe('materials/test');
});
