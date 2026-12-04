'use strict';

const bcrypt = require('bcryptjs');
const { Op, QueryTypes } = require('sequelize');

const DEMO_PASSWORD = 'Aklat-Demo-2026';
const SEEDED_SCHOOL_IDS = ['SU-2024-0001', 'SU-2024-0002', 'SU-2024-0003', 'SU-2024-0004'];

module.exports = {
  async up(queryInterface) {
    if (process.env.NODE_ENV === 'production') return;

    const hash = await bcrypt.hash(DEMO_PASSWORD, 10);
    await queryInterface.bulkUpdate(
      'users',
      { password_hash: hash },
      { password_hash: null }
    );
  },

  async down(queryInterface) {
    const accounts = await queryInterface.sequelize.query(
      'SELECT user_id, password_hash FROM users WHERE school_id IN (:schoolIds) AND password_hash IS NOT NULL',
      { replacements: { schoolIds: SEEDED_SCHOOL_IDS }, type: QueryTypes.SELECT }
    );
    for (const account of accounts) {
      if (await bcrypt.compare(DEMO_PASSWORD, account.password_hash)) {
        await queryInterface.bulkUpdate('users', { password_hash: null }, { user_id: account.user_id });
      }
    }
  },
};
