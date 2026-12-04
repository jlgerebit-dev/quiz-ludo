module.exports = (sequelize, DataTypes) =>
  sequelize.define(
    'Host',
    {
      host_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      username: { type: DataTypes.STRING(50), allowNull: false },
    },
    { tableName: 'hosts', timestamps: false }
  );
