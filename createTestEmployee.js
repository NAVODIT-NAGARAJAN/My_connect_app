/**
 * Development helper, kept under its old name.
 *
 * It now delegates to scripts/bootstrap.js so the created account matches the
 * multi-tenant schema:
 *   node createTestEmployee.js --employeeId ADMIN001 --password "TestPass123!"
 */
require('./scripts/bootstrap');
