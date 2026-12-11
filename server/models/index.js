const sequelize = require('../config/db');
const User = require('./user.model');
const Material = require('./material.model');
const AuditLog = require('./auditLog.model');
const Favorite = require('./favorite.model');

User.hasMany(Material, { foreignKey: { name: 'ownerId', allowNull: false }, as: 'materials', onDelete: 'CASCADE' });
Material.belongsTo(User, { foreignKey: { name: 'ownerId', allowNull: false }, as: 'owner' });

User.belongsToMany(Material, { through: Favorite, foreignKey: 'userId', otherKey: 'materialId', as: 'favorites', onDelete: 'CASCADE' });
Material.belongsToMany(User, { through: Favorite, foreignKey: 'materialId', otherKey: 'userId', as: 'favoritedBy', onDelete: 'CASCADE' });
Favorite.belongsTo(Material, { foreignKey: 'materialId', as: 'material', onDelete: 'CASCADE' });

module.exports = { sequelize, User, Material, AuditLog, Favorite };
