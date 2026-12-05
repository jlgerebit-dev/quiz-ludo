const { execFileSync } = require('node:child_process');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '../..');

function readConfig(environment) {
  const output = execFileSync(process.execPath, ['-e', `
    const env = require(${JSON.stringify(path.join(root, 'src/config/env.js'))});
    const database = require(${JSON.stringify(path.join(root, 'src/config/database.js'))});
    process.stdout.write(JSON.stringify({
      host: env.db.host,
      database: database[env.nodeEnv],
      testDatabase: database.test.database,
    }));
  `], {
    cwd: os.tmpdir(),
    env: {
      PATH: process.env.PATH,
      ...environment,
    },
    encoding: 'utf8',
  });
  return JSON.parse(output);
}

test('DATABASE_URL replaces the discrete database settings and enables configured SSL', () => {
  const config = readConfig({
    NODE_ENV: 'production',
    DATABASE_URL: 'postgres://tester:secret@127.0.0.1:5432/quiz_ludo',
    HUB_API_KEY: 'hub-test',
    JWT_SECRET: 'jwt-test',
    CORS_ORIGINS: 'https://allowed.example',
    DB_SSL: 'true',
  });

  expect(config.host).toBeUndefined();
  expect(config.database.use_env_variable).toBe('DATABASE_URL');
  expect(config.database.dialectOptions.ssl).toMatchObject({
    require: true,
    rejectUnauthorized: false,
  });
});

test('test mode uses the isolated local database instead of DATABASE_URL', () => {
  const config = readConfig({
    NODE_ENV: 'test',
    DATABASE_URL: 'postgres://tester:secret@127.0.0.1:5432/production_db',
    DB_HOST: '127.0.0.1',
    DB_PORT: '5432',
    DB_NAME: 'quiz_ludo',
    DB_USER: 'tester',
    DB_PASSWORD: 'local-test-password',
    HUB_API_KEY: 'hub-test',
    JWT_SECRET: 'jwt-test',
    CORS_ORIGINS: 'https://allowed.example',
  });

  expect(config.database.database).toBe('quiz_ludo_test');
  expect(config.database.use_env_variable).toBeUndefined();
});
