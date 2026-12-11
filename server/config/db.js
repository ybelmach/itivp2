const { Sequelize } = require('sequelize');
const { databaseUrl, databaseSsl } = require('./env');

const sequelize = new Sequelize(databaseUrl, {
  dialect: 'postgres',
  logging: false,
  dialectOptions: databaseSsl ? { ssl: { require: true, rejectUnauthorized: true } } : {},
  pool: { max: 5, idle: 10000 },
});

module.exports = sequelize;
