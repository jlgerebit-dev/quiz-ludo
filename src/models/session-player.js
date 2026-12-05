module.exports = (sequelize, DataTypes) =>
  sequelize.define(
    'SessionPlayer',
    {
      session_player_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      session_id: { type: DataTypes.INTEGER, allowNull: false },
      user_id: { type: DataTypes.INTEGER, allowNull: true },
      nickname: { type: DataTypes.STRING(40), allowNull: false },
      color: { type: DataTypes.STRING(10), allowNull: false },
      score: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      token_1_pos: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      token_2_pos: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      is_bot: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      bot_action_at: { type: DataTypes.DOUBLE, allowNull: true },
      last_seen: { type: DataTypes.DOUBLE, allowNull: true },
      joined_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    },
    { tableName: 'session_players', timestamps: false }
  );
