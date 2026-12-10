const AuditLog = require('../models/AuditLog');

function snapshotChanges(before, after, fields) {
    const changes = {};

    for (const field of fields) {
        const oldValue = before ? before[field] : undefined;
        const newValue = after ? after[field] : undefined;
        const oldString = oldValue == null ? oldValue : String(oldValue);
        const newString = newValue == null ? newValue : String(newValue);

        if (oldString !== newString) {
            changes[field] = { from: oldValue ?? null, to: newValue ?? null };
        }
    }

    return Object.keys(changes).length > 0 ? changes : null;
}

async function recordAudit({ req, organizationId, branchId, actorId, action, resource, resourceId, changes = null }) {
    await AuditLog.create({
        organizationId,
        branchId: branchId || null,
        actorId,
        action,
        resource,
        resourceId,
        changes,
        requestId: req.id || req.headers['x-request-id']
    });
}

module.exports = { snapshotChanges, recordAudit };
