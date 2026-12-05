// ONE Sequelize instance (one connection pool) for the whole API.
// Every other file imports it from here - nobody opens a second one.
const { Sequelize, DataTypes } = require('sequelize');
const env = require('../config/env');
const dbConfig = require('../config/database')[env.nodeEnv];

const sequelize = dbConfig.use_env_variable
  ? new Sequelize(process.env[dbConfig.use_env_variable], dbConfig)
  : new Sequelize(dbConfig.database, dbConfig.username, dbConfig.password, dbConfig);

const User = require('./user')(sequelize, DataTypes);
const QuestionSet = require('./question-set')(sequelize, DataTypes);
const Host = require('./host')(sequelize, DataTypes);
const Question = require('./question')(sequelize, DataTypes);
const Session = require('./session')(sequelize, DataTypes);
const SessionPlayer = require('./session-player')(sequelize, DataTypes);
const Answer = require('./answer')(sequelize, DataTypes);

Host.belongsTo(User, { foreignKey: 'user_id', as: 'user' });
QuestionSet.belongsTo(Host, { foreignKey: 'host_id', as: 'host' });
QuestionSet.hasMany(Question, { foreignKey: 'question_set_id', as: 'questions' });
Question.belongsTo(QuestionSet, { foreignKey: 'question_set_id', as: 'question_set' });
Session.hasMany(SessionPlayer, { foreignKey: 'session_id', as: 'players' });
Session.belongsTo(QuestionSet, { foreignKey: 'question_set_id', as: 'question_set' });
SessionPlayer.belongsTo(User, { foreignKey: 'user_id', as: 'user' });
Session.hasMany(Answer, { foreignKey: 'session_id', as: 'answers' });
Answer.belongsTo(Session, { foreignKey: 'session_id', as: 'session' });
Answer.belongsTo(Question, { foreignKey: 'question_id', as: 'question' });
Answer.belongsTo(SessionPlayer, { foreignKey: 'session_player_id', as: 'player' });

module.exports = {
  sequelize, Sequelize, DataTypes, User, QuestionSet, Host, Question, Session, SessionPlayer, Answer,
};
