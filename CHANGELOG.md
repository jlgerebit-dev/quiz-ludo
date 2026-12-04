# Changelog

All notable changes, newest first.

## [x.y.z] (Weeks 15 to 16): [Your summary]
- [Your change]

## [x.y.z] (Week 14): [Your summary]
- [Your change]

## [x.y.z] (Week 13): [Your summary]
- [Your change]

## [Unreleased] (Week 12): authentication and authorization
- Added password hashing, registration, login, bearer-token identity, and
  administrator-only user listing and role changes.
- Added a password migration and development/test demo-account seeders; production
  seed runs do not assign demo credentials or add a demo administrator.
- Added authentication API tests and a 36-request Postman collection.
- Updated session joining and its Postman collection to use bearer-token identity.
- Isolated Jest from the development database by using a separate `_test` database.

## 1.0.0 (Weeks 10 to 11): foundation
- Set up the Express and Sequelize API with PostgreSQL migrations for the game schema.
- Added sample seed data and the Library Game Hub results endpoint.
- Documented the game and initial database setup in the README.
