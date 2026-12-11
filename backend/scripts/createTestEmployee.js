/**
 * Development helper, kept under its old name.
 *
 * It delegates to bootstrap.js so the created account matches the
 * multi-tenant schema:
 *   node scripts/createTestEmployee.js --employeeId ADMIN001 --password "TestPass123!"
 */
require('./bootstrap');
