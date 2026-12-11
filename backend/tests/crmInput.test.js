const { describe, it } = require('node:test');
const assert = require('node:assert/strict');

const { pagination, searchRegex, requiredDate, optionalNumber } = require('../utils/crmInput');
const { scopedListFilter } = require('../utils/crmScope');

const org = '507f1f77bcf86cd799439011';
const branch = '507f1f77bcf86cd799439012';

function user(role = 'org_admin') {
    return { role, organizationId: org, branchId: branch, id: '507f1f77bcf86cd799439013' };
}

describe('CRM input and scope rules', () => {
    it('validates pagination bounds and calculates pages', () => {
        assert.deepEqual(pagination({ page: '2', limit: '10' }), { page: 2, limit: 10 });
        assert.throws(() => pagination({ page: '0' }), /positive integer/);
        assert.throws(() => pagination({ limit: '101' }), /between 1 and 100/);
    });

    it('escapes search patterns and parses dates and numbers', () => {
        assert.equal(searchRegex('a.b').test('A.b customer'), true);
        assert.equal(searchRegex('a.b').test('axb customer'), false);
        assert.equal(requiredDate('2026-01-01', 'scheduledAt') instanceof Date, true);
        assert.equal(optionalNumber('125.50', 'expectedValue'), 125.5);
        assert.throws(() => optionalNumber('-1', 'expectedValue'), /between/);
    });

    it('pins every tenant list to the organization and branch role', () => {
        assert.deepEqual(scopedListFilter(user(), {}), {
            organizationId: org
        });
        assert.deepEqual(scopedListFilter(user('branch_manager'), {}), {
            organizationId: org,
            branchId: branch
        });
        assert.deepEqual(scopedListFilter({ role: 'employee', organizationId: org, branchId: branch, id: 'employee-id' }, {}, { assignedToEmployee: true }), {
            organizationId: org,
            branchId: branch,
            assignedTo: 'employee-id'
        });
    });
});
