const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const Favorite = sequelize.define('Favorite', {
  userId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    primaryKey: true,
  },
  note: {
    type: DataTypes.STRING(500),
    allowNull: false,
    defaultValue: '',
  },
  materialId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    primaryKey: true,
  },
}, {
  tableName: 'favorites',
  updatedAt: false,
});

module.exports = Favorite;
