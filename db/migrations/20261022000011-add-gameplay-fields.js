'use strict';

const { DataTypes } = require('sequelize');

module.exports = {
  async up(queryInterface) {
    await queryInterface.addColumn('sessions', 'question_round', {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    });
    await queryInterface.addColumn('sessions', 'question_started_at', {
      type: DataTypes.DATE,
      allowNull: true,
    });
    await queryInterface.addColumn('session_players', 'bot_action_at', {
      type: DataTypes.DOUBLE,
      allowNull: true,
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('session_players', 'bot_action_at');
    await queryInterface.removeColumn('sessions', 'question_started_at');
    await queryInterface.removeColumn('sessions', 'question_round');
  },
};
