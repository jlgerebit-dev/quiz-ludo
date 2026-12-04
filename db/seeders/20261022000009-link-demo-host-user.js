'use strict';

module.exports = {
  async up(queryInterface) {
    if (process.env.NODE_ENV === 'production') return;

    await queryInterface.sequelize.query(`
      UPDATE hosts
      SET user_id = users.user_id
      FROM users
      WHERE hosts.host_id = 1
        AND users.school_id = 'SU-2024-0002'
    `);
  },

  async down(queryInterface) {
    if (process.env.NODE_ENV === 'production') return;
    await queryInterface.bulkUpdate('hosts', { user_id: null }, { host_id: 1 });
  },
};
