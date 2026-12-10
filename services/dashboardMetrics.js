const Customer = require('../models/Customer');
const Lead = require('../models/Lead');
const FollowUp = require('../models/FollowUp');
const CallLog = require('../models/CallLog');
const { emitScoped } = require('./realtime');
const logger = require('../utils/logger');

// Counts behind the organization dashboard. Each is a real query, and the
// event is emitted only after all of them resolve.
async function metricsFor(organizationId) {
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const base = { organizationId };

    const [customers, leads, openLeads, followUpsDue, callsToday] = await Promise.all([
        Customer.countDocuments({ ...base, isActive: true }),
        Lead.countDocuments({ ...base, isActive: true }),
        Lead.countDocuments({ ...base, isActive: true, status: { $nin: ['won', 'lost'] } }),
        FollowUp.countDocuments({ ...base, status: 'scheduled', scheduledAt: { $lte: now } }),
        CallLog.countDocuments({ ...base, createdAt: { $gte: startOfDay } })
    ]);

    return {
        organizationId: String(organizationId),
        customers,
        leads,
        openLeads,
        followUpsDue,
        callsToday,
        generatedAt: now.toISOString()
    };
}

async function publish(organizationId) {
    const metrics = await metricsFor(organizationId);
    emitScoped('dashboard:metrics_updated', { organizationId, payload: { metrics } });
    return metrics;
}

// Publishes without blocking or failing the request that triggered it. A
// metrics failure must never roll back the change that already succeeded.
function publishLater(organizationId) {
    if (!organizationId) return;
    publish(organizationId).catch((error) => {
        logger.error('Dashboard metrics publish failed', {
            organizationId: String(organizationId),
            message: error.message
        });
    });
}

module.exports = { metricsFor, publish, publishLater };
