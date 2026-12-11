const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const ROLES = ['user', 'moderator', 'admin'];

const SECRET_FIELDS = ['passwordHash', 'refreshTokenHash', 'refreshTokenExpiresAt', 'failedLoginAttempts', 'lockUntil'];

const User = sequelize.define('User', {
  email: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
    validate: { isEmail: true },
  },
  passwordHash: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  role: {
    type: DataTypes.ENUM(...ROLES),
    allowNull: false,
    defaultValue: 'user',
  },
  failedLoginAttempts: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 0,
  },
  lockUntil: {
    type: DataTypes.DATE,
    allowNull: true,
  },
  refreshTokenHash: {
    type: DataTypes.STRING(64),
    allowNull: true,
    unique: true,
  },
  refreshTokenExpiresAt: {
    type: DataTypes.DATE,
    allowNull: true,
  },
}, {
  tableName: 'users',
  defaultScope: {
    attributes: { exclude: SECRET_FIELDS },
  },
  scopes: {
    withSecrets: { attributes: { include: SECRET_FIELDS } },
  },
});

User.ROLES = ROLES;

User.hasRoleAtLeast = (role, required) => ROLES.indexOf(role) >= ROLES.indexOf(required);

module.exports = User;
