const mongoose = require('mongoose');
const Branch = require('../models/Branch');
const CallLog = require('../models/CallLog');
const Customer = require('../models/Customer');
const Employee = require('../models/Employee');
const FollowUp = require('../models/FollowUp');
const Lead = require('../models/Lead');
const { ValidationError } = require('../utils/errors');
const { optionalDate } = require('../utils/crmInput');
const { isCrossTenant } = require('../utils/tenantScope');
const { requiredObjectId } = require('../utils/validators');

const MAX_RANGE_MS = 366 * 24 * 60 * 60 * 1000;

function resolveRange(query = {}) {
    const to = optionalDate(query.to, 'to') || new Date();
    const from = optionalDate(query.from, 'from') || new Date(to.getTime() - 30 * 24 * 60 * 60 * 1000);
    if (from > to) {
        throw new ValidationError('from must be on or before to.');
    }
    if (to.getTime() - from.getTime() > MAX_RANGE_MS) {
        throw new ValidationError('The report range must not exceed 366 days.');
    }
    return { from, to };
}

async function resolveScope(user, query = {}) {
    if (!user) {
        throw new ValidationError('Authentication required.');
    }

    const crossTenant = isCrossTenant(user);
    const organizationId = crossTenant ? requiredObjectId(query.organizationId, 'organizationId') : user.organizationId;
    if (!organizationId) {
        throw new ValidationError('This account is not linked to an organization.');
    }

    let branchId = null;
    if (user.role === 'branch_manager' || user.role === 'employee') {
        branchId = user.branchId || null;
    } else if (query.branchId) {
        branchId = requiredObjectId(query.branchId, 'branchId');
        const branch = await Branch.findOne({ _id: branchId, organizationId }).select('_id').lean();
        if (!branch) {
            throw new ValidationError('branchId does not belong to this organization.');
        }
    }

    const { from, to } = resolveRange(query);
    return { organizationId: String(organizationId), branchId: branchId ? String(branchId) : null, from, to };
}

function objectId(value) {
    return value ? new mongoose.Types.ObjectId(String(value)) : value;
}

function baseFilter(scope) {
    const filter = { organizationId: objectId(scope.organizationId) };
    if (scope.branchId) filter.branchId = objectId(scope.branchId);
    return filter;
}

function employeeFilter(user, filter, field) {
    if (user.role === 'employee') {
        filter[field] = objectId(user.id);
    }
    return filter;
}

function groupCounts(rows, keyName) {
    return rows.map((row) => ({ [keyName]: row._id || 'unknown', count: row.count }));
}

async function buildOverviewReport({ user, query = {} } = {}) {
    const scope = await resolveScope(user, query);
    const dateFilter = { createdAt: { $gte: scope.from, $lte: scope.to } };
    const leadFilter = employeeFilter(user, { ...baseFilter(scope), isActive: true, ...dateFilter }, 'assignedTo');
    const customerFilter = {
        ...baseFilter(scope),
        isActive: true,
        ...dateFilter
    };
    if (user.role === 'employee') {
        // Employees see branch customer volume, while their personal leads,
        // calls, and follow-ups below remain self-scoped.
        customerFilter.branchId = objectId(scope.branchId);
    }
    const callFilter = employeeFilter(user, { ...baseFilter(scope), ...dateFilter }, 'employeeId');
    const followUpDueFilter = employeeFilter(user, {
        ...baseFilter(scope),
        status: 'scheduled',
        scheduledAt: { $gte: scope.from, $lte: scope.to }
    }, 'assignedTo');

    const [
        customers,
        leads,
        wonLeads,
        lostLeads,
        leadsByStatusRows,
        leadsByPriorityRows,
        callsByStatusRows,
        callsByDayRows,
        callTotalsRows,
        followUpsDue,
        employeeCallRows,
        employeeLeadRows,
        employeeFollowUpRows
    ] = await Promise.all([
        Customer.countDocuments(customerFilter),
        Lead.countDocuments(leadFilter),
        Lead.countDocuments({ ...leadFilter, status: 'won' }),
        Lead.countDocuments({ ...leadFilter, status: 'lost' }),
        Lead.aggregate([
            { $match: leadFilter },
            { $group: { _id: '$status', count: { $sum: 1 } } },
            { $sort: { count: -1, _id: 1 } }
        ]),
        Lead.aggregate([
            { $match: leadFilter },
            { $group: { _id: '$priority', count: { $sum: 1 } } },
            { $sort: { count: -1, _id: 1 } }
        ]),
        CallLog.aggregate([
            { $match: callFilter },
            { $group: { _id: '$status', count: { $sum: 1 } } },
            { $sort: { count: -1, _id: 1 } }
        ]),
        CallLog.aggregate([
            { $match: callFilter },
            {
                $group: {
                    _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
                    calls: { $sum: 1 },
                    answered: { $sum: { $cond: [{ $ne: ['$answeredAt', null] }, 1, 0] } },
                    missed: { $sum: { $cond: [{ $eq: ['$status', 'missed'] }, 1, 0] } },
                    talkSeconds: {
                        $sum: {
                            $cond: [
                                { $ne: ['$answeredAt', null] },
                                { $ifNull: ['$durationSeconds', 0] },
                                0
                            ]
                        }
                    }
                }
            },
            { $sort: { _id: 1 } }
        ]),
        CallLog.aggregate([
            { $match: callFilter },
            {
                $group: {
                    _id: null,
                    calls: { $sum: 1 },
                    answeredCalls: { $sum: { $cond: [{ $ne: ['$answeredAt', null] }, 1, 0] } },
                    missedCalls: { $sum: { $cond: [{ $eq: ['$status', 'missed'] }, 1, 0] } },
                    talkSeconds: {
                        $sum: {
                            $cond: [
                                { $ne: ['$answeredAt', null] },
                                { $ifNull: ['$durationSeconds', 0] },
                                0
                            ]
                        }
                    }
                }
            }
        ]),
        FollowUp.countDocuments(followUpDueFilter),
        CallLog.aggregate([
            { $match: user.role === 'employee' ? { ...callFilter } : { ...callFilter, employeeId: { $ne: null } } },
            {
                $group: {
                    _id: '$employeeId',
                    calls: { $sum: 1 },
                    answered: { $sum: { $cond: [{ $ne: ['$answeredAt', null] }, 1, 0] } },
                    missed: { $sum: { $cond: [{ $eq: ['$status', 'missed'] }, 1, 0] } },
                    talkSeconds: {
                        $sum: {
                            $cond: [
                                { $ne: ['$answeredAt', null] },
                                { $ifNull: ['$durationSeconds', 0] },
                                0
                            ]
                        }
                    }
                }
            }
        ]),
        Lead.aggregate([
            { $match: user.role === 'employee' ? { ...leadFilter } : { ...leadFilter, assignedTo: { $ne: null } } },
            {
                $group: {
                    _id: '$assignedTo',
                    leadsAssigned: { $sum: 1 },
                    leadsWon: { $sum: { $cond: [{ $eq: ['$status', 'won'] }, 1, 0] } }
                }
            }
        ]),
        FollowUp.aggregate([
            {
                $match: employeeFilter(user, {
                    ...baseFilter(scope),
                    status: 'completed',
                    completedAt: { $gte: scope.from, $lte: scope.to }
                }, 'assignedTo')
            },
            { $group: { _id: '$assignedTo', followUpsCompleted: { $sum: 1 } } }
        ])
    ]);

    const callTotals = callTotalsRows[0] || { calls: 0, answeredCalls: 0, missedCalls: 0, talkSeconds: 0 };
    const performanceById = new Map();
    const ensurePerformance = (employeeId) => {
        const id = String(employeeId);
        if (!performanceById.has(id)) {
            performanceById.set(id, {
                employeeId: id,
                name: 'Unknown employee',
                calls: 0,
                answered: 0,
                missed: 0,
                talkSeconds: 0,
                leadsAssigned: 0,
                leadsWon: 0,
                followUpsCompleted: 0
            });
        }
        return performanceById.get(id);
    };

    employeeCallRows.forEach((row) => {
        if (!row._id) return;
        const item = ensurePerformance(row._id);
        item.calls = row.calls;
        item.answered = row.answered;
        item.missed = row.missed;
        item.talkSeconds = row.talkSeconds;
    });
    employeeLeadRows.forEach((row) => {
        if (!row._id) return;
        const item = ensurePerformance(row._id);
        item.leadsAssigned = row.leadsAssigned;
        item.leadsWon = row.leadsWon;
    });
    employeeFollowUpRows.forEach((row) => {
        if (!row._id) return;
        ensurePerformance(row._id).followUpsCompleted = row.followUpsCompleted;
    });

    if (user.role === 'employee' && !performanceById.has(String(user.id))) {
        ensurePerformance(user.id);
    }

    const employeeIds = [...performanceById.keys()];
    if (employeeIds.length) {
        const employees = await Employee.find({ _id: { $in: employeeIds } }).select('name').lean();
        const names = new Map(employees.map((employee) => [String(employee._id), employee.name]));
        performanceById.forEach((item) => {
            item.name = names.get(item.employeeId) || item.name;
        });
    }

    const employeePerformance = [...performanceById.values()].sort((a, b) =>
        b.calls - a.calls || b.leadsWon - a.leadsWon || a.name.localeCompare(b.name));

    return {
        organizationId: scope.organizationId,
        branchId: scope.branchId,
        from: scope.from.toISOString(),
        to: scope.to.toISOString(),
        generatedAt: new Date().toISOString(),
        totals: {
            customers,
            leads,
            openLeads: Math.max(0, leads - wonLeads - lostLeads),
            wonLeads,
            lostLeads,
            followUpsDue,
            calls: callTotals.calls,
            answeredCalls: callTotals.answeredCalls,
            missedCalls: callTotals.missedCalls,
            talkSeconds: callTotals.talkSeconds
        },
        leadsByStatus: groupCounts(leadsByStatusRows, 'status'),
        leadsByPriority: groupCounts(leadsByPriorityRows, 'priority'),
        callsByStatus: groupCounts(callsByStatusRows, 'status'),
        callsByDay: callsByDayRows.map((row) => ({
            date: row._id,
            calls: row.calls,
            answered: row.answered,
            missed: row.missed,
            talkSeconds: row.talkSeconds
        })),
        employeePerformance
    };
}

module.exports = {
    buildOverviewReport,
    resolveRange,
    resolveScope
};
