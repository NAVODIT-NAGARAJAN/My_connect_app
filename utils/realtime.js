const { emitScoped } = require('../services/realtime');

const CALL_EVENT_BY_STATUS = {
    initiated: 'call:incoming',
    ringing: 'call:ringing',
    answered: 'call:answered',
    completed: 'call:completed',
    missed: 'call:missed',
    failed: 'call:failed'
};

// Emits a call event only when the status transition is new. Outgoing calls
// have no "incoming" moment, so their initial state is not announced.
function emitCallEvent(document, { transitioned = true } = {}) {
    if (!transitioned) return false;
    const event = CALL_EVENT_BY_STATUS[document.status];
    if (document.status === 'initiated' && document.direction !== 'incoming') return false;
    if (!event) return false;
    return emitAfterSave(event, document, { call: document.toSafeObject() });
}

function emitAfterSave(event, document, payload = document) {
    if (!document || !document.organizationId) return false;
    const id = document._id ? String(document._id) : null;
    return emitScoped(event, {
        organizationId: document.organizationId,
        branchId: document.branchId,
        employeeId: document.assignedTo || document.ownerEmployeeId || document.employeeId,
        payload: {
            ...payload,
            eventId: id ? `${event}:${id}:${document.status || ''}` : null
        }
    });
}

module.exports = { emitAfterSave, emitCallEvent, CALL_EVENT_BY_STATUS };
