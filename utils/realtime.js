const { emitScoped, roomForEmployee } = require('../services/realtime');

function emitCallEvent(document) {
    const status = document.status;
    const eventByStatus = {
        initiated: document.direction === 'incoming' ? 'call:incoming' : null,
        ringing: 'call:ringing',
        answered: 'call:answered',
        completed: 'call:completed',
        missed: 'call:missed',
        failed: 'call:failed'
    };
    const event = eventByStatus[status];
    if (event) emitAfterSave(event, document, { call: document.toSafeObject() });
}

function emitAfterSave(event, document, payload = document) {
    if (!document || !document.organizationId) return;
    emitScoped(event, {
        organizationId: document.organizationId,
        branchId: document.branchId,
        employeeId: document.assignedTo || document.ownerEmployeeId || document.employeeId,
        payload
    });
}

module.exports = { emitAfterSave, emitCallEvent };
