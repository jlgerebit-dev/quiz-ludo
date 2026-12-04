'use strict';

const { DataTypes } = require('sequelize');

module.exports = {
  async up(queryInterface) {
    await queryInterface.addColumn('hosts', 'user_id', {
      type: DataTypes.INTEGER,
      allowNull: true,
    });

    await queryInterface.addConstraint('hosts', {
      fields: ['user_id'],
      type: 'unique',
      name: 'uq_hosts_user_id',
    });

    await queryInterface.addConstraint('hosts', {
      fields: ['user_id'],
      type: 'foreign key',
      name: 'fk_hosts_user',
      references: { table: 'users', field: 'user_id' },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL',
    });
  },

  async down(queryInterface) {
    await queryInterface.removeConstraint('hosts', 'fk_hosts_user');
    await queryInterface.removeConstraint('hosts', 'uq_hosts_user_id');
    await queryInterface.removeColumn('hosts', 'user_id');
  },
};
