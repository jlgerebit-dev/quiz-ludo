module.exports = (sequelize, DataTypes) =>
  sequelize.define(
    'Host',
    {
      host_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      username: { type: DataTypes.STRING(50), allowNull: false },
      password_hash: { type: DataTypes.STRING(255), allowNull: false },
      user_id: { type: DataTypes.INTEGER, allowNull: true, unique: true },
    },
    { tableName: 'hosts', timestamps: false }
  );
