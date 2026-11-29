// Только для локального Compose: дополняет данные, не пересоздавая таблицы.
const bcrypt = require('bcrypt');
const { sequelize, User, Material } = require('../models');

async function run() {
  if (process.env.DEMO_LOCAL_STACK !== 'true' || process.env.NODE_ENV !== 'development') {
    throw new Error('Демонстрационные данные разрешены только в локальном стеке');
  }
  const passwordHash = await bcrypt.hash('DemoPassword123!', 12);
  const users = {};
  for (const role of ['admin', 'moderator', 'user']) {
    const email = `demo.${role}@example.com`;
    const [user, created] = await User.findOrCreate({ where: { email }, defaults: { passwordHash, role } });
    users[role] = user;
    if (!created) console.log(`${email} уже существует; пароль и роль не менялись`);
  }
  const entries = [
    { title: 'Введение в информатику и Python', type: 'lecture', subject: 'Программирование', author: 'Ana Bell, MIT', description: 'Конспект первой лекции MIT OpenCourseWare.', fileUrl: 'https://ocw.mit.edu/courses/6-100l-introduction-to-cs-and-programming-using-python-fall-2022/resources/mit6_100l_f22_lec01_pdf/', tags: ['python', 'mit'] },
    { title: 'Типы, переменные и операторы Java', type: 'presentation', subject: 'Программирование', author: 'MIT OpenCourseWare', description: 'Презентация к лекции по программированию на Java.', fileUrl: 'https://ocw.mit.edu/courses/6-092-introduction-to-programming-in-java-january-iap-2010/resources/mit6_092iap10_lec01/', tags: ['java', 'mit'] },
    { title: 'Think Python, 2nd Edition', type: 'book', subject: 'Программирование', author: 'Allen B. Downey', description: 'Свободно доступная книга по основам Python, Green Tea Press.', fileUrl: 'https://greenteapress.com/thinkpython2/thinkpython2.pdf', tags: ['python', 'book'] },
  ];
  for (const entry of entries) {
    await Material.findOrCreate({ where: { title: entry.title, ownerId: users.admin.id }, defaults: entry });
  }
  console.log('Локальные demo.admin, demo.moderator и demo.user @example.com. Пароль новых аккаунтов: DemoPassword123!');
  console.log('Добавлены ссылки на открытые материалы MIT OpenCourseWare и Green Tea Press.');
}

run().catch((err) => { console.error(err.message); process.exitCode = 1; }).finally(() => sequelize.close());
