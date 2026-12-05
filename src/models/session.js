module.exports = (sequelize, DataTypes) =>
  sequelize.define(
    'Session',
    {
      session_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      code: { type: DataTypes.STRING(6), allowNull: false, unique: true },
      host_id: { type: DataTypes.INTEGER, allowNull: false },
      question_set_id: { type: DataTypes.INTEGER, allowNull: false },
      status: { type: DataTypes.STRING(10), allowNull: false, defaultValue: 'waiting' },
      current_question_index: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      question_round: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      question_started_at: { type: DataTypes.DATE, allowNull: true },
      round_winner_id: { type: DataTypes.INTEGER, allowNull: true },
      roll_pending: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      roll_deadline: { type: DataTypes.DOUBLE, allowNull: true },
      started_at: { type: DataTypes.DATE, allowNull: true },
      ended_at: { type: DataTypes.DATE, allowNull: true },
      created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
      last_event: { type: DataTypes.STRING(255), allowNull: true },
      last_die: { type: DataTypes.INTEGER, allowNull: true },
      winner_nickname: { type: DataTypes.STRING(40), allowNull: true },
    },
    { tableName: 'sessions', timestamps: false }
  );
