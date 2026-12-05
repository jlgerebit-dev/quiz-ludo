// Loads .env once and fails fast when a required key is missing.
require('dotenv').config({ quiet: true });

const nodeEnv = process.env.NODE_ENV || 'development';
const databaseUrl = process.env.DATABASE_URL?.trim();
const useDatabaseUrl = Boolean(databaseUrl) && nodeEnv !== 'test';
const required = [
  'HUB_API_KEY',
  'JWT_SECRET',
  'CORS_ORIGINS',
  ...(!useDatabaseUrl
    ? ['DB_HOST', 'DB_PORT', 'DB_NAME', 'DB_USER', 'DB_PASSWORD']
    : []),
];
const missing = required.filter((key) => !process.env[key]);

if (missing.length > 0) {
  throw new Error(
    `Missing required .env keys: ${missing.join(', ')}. ` +
      'Copy .env.example to .env and fill in your own values.'
  );
}

const dbSslValue = (process.env.DB_SSL || 'false').trim().toLowerCase();
if (dbSslValue !== 'true' && dbSslValue !== 'false') {
  throw new Error('DB_SSL must be either "true" or "false".');
}

module.exports = {
  nodeEnv,
  port: Number(process.env.PORT) || 3001,
  hubApiKey: process.env.HUB_API_KEY,
  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN || '1h',
  },
  bcryptRounds: 10,
  corsOrigins: process.env.CORS_ORIGINS.split(',').map((origin) => origin.trim()).filter(Boolean),
  db: {
    url: useDatabaseUrl ? databaseUrl : null,
    ssl: dbSslValue === 'true',
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    name: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
  },
};
