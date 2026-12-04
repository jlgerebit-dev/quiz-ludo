'use strict';

const bcrypt = require('bcryptjs');
const { Op } = require('sequelize');

const ADMIN_SCHOOL_ID = 'SU-2099-0005';
const DEMO_PASSWORD = 'Aklat-Demo-2026';

module.exports = {
  async up(queryInterface) {
    if (process.env.NODE_ENV === 'production') return;

    await queryInterface.bulkUpdate(
      'users',
      { role: 'HOST' },
      { school_id: 'SU-2024-0002', role: { [Op.ne]: 'ADMIN' } }
    );

    await queryInterface.bulkInsert(
      'users',
      [{
        school_id: ADMIN_SCHOOL_ID,
        full_name: 'Demo Administrator',
        email: 'demo.admin@quiz-ludo.local',
        role: 'ADMIN',
        password_hash: await bcrypt.hash(DEMO_PASSWORD, 10),
        created_at: new Date('2026-10-18T08:00:00Z'),
      }],
      { ignoreDuplicates: true }
    );

    await queryInterface.sequelize.query(
      `SELECT setval(pg_get_serial_sequence('users', 'user_id'), COALESCE((SELECT MAX(user_id) FROM users), 1))`
    );
  },

  async down(queryInterface) {
    if (process.env.NODE_ENV === 'production') return;

    await queryInterface.bulkDelete('users', { school_id: ADMIN_SCHOOL_ID }, {});
    await queryInterface.bulkUpdate(
      'users',
      { role: 'player' },
      { school_id: 'SU-2024-0002', role: 'HOST' }
    );
  },
};
