const Employee = require('../models/Employee');
const Organization = require('../models/Organization');
const { verifyAccessToken } = require('../utils/tokens');
const { toAuthenticationError } = require('../middleware/authMiddleware');
const logger = require('../utils/logger');

const ORG_PREFIX = 'org:';
const BRANCH_PREFIX = 'branch:';
const EMPLOYEE_PREFIX = 'employee:';
const availabilityValues = new Set(['online', 'away', 'busy', 'offline']);

let io = null;
const presence = new Map();
// Re-checked every sweep so a deactivated or revoked account cannot keep a
// socket that was valid when it connected. Kept short so tests can cover it.
const REVALIDATION_INTERVAL_MS = 15000;
const STALE_AFTER_MS = 120000;

function roomForOrganization(id) { return `${ORG_PREFIX}${String(id)}`; }
function roomForBranch(id) { return `${BRANCH_PREFIX}${String(id)}`; }
function roomForEmployee(id) { return `${EMPLOYEE_PREFIX}${String(id)}`; }

function safeUser(employee) {
    return {
        id: String(employee._id),
        employeeId: employee.employeeId,
        name: employee.name,
        role: employee.role,
        organizationId: employee.organizationId ? String(employee.organizationId) : null,
        branchId: employee.branchId ? String(employee.branchId) : null
    };
}

function socketUser(employee) {
    return safeUser(employee);
}

async function authenticateSocket(socket, next) {
    try {
        const token = socket.handshake.auth && socket.handshake.auth.token;
        if (!token || typeof token !== 'string') {
            const error = new Error('Authentication required.');
            error.data = { code: 'TOKEN_REQUIRED' };
            return next(error);
        }

        const decoded = verifyAccessToken(token);
        if (!decoded || !decoded.sub) {
            const error = new Error('Invalid token.');
            error.data = { code: 'INVALID_TOKEN' };
            return next(error);
        }

        const employee = await Employee.findById(decoded.sub).lean();
        if (!employee || employee.isActive === false) {
            const error = new Error('This account is inactive or no longer exists.');
            error.data = { code: employee ? 'ACCOUNT_INACTIVE' : 'INVALID_TOKEN' };
            return next(error);
        }

        const storedOrg = employee.organizationId ? String(employee.organizationId) : null;
        const tokenOrg = decoded.organizationId || null;
        if (storedOrg !== tokenOrg) {
            const error = new Error('Token is out of date.');
            error.data = { code: 'TOKEN_STALE' };
            return next(error);
        }

        socket.data.user = socketUser(employee);
        socket.data.availability = 'online';
        socket.data.lastSeenAt = Date.now();
        return next();
    } catch (error) {
        const authError = toAuthenticationError(error);
        const socketError = new Error(authError.message);
        socketError.data = { code: authError.code || 'INVALID_TOKEN' };
        return next(socketError);
    }
}

function presenceKey(user) {
    return String(user.id);
}

function addPresence(user) {
    const key = presenceKey(user);
    const current = presence.get(key) || { count: 0, user, availability: 'online' };
    const wasOffline = current.count === 0;
    current.count += 1;
    current.availability = 'online';
    presence.set(key, current);
    return wasOffline;
}

function removePresence(user) {
    const key = presenceKey(user);
    const current = presence.get(key);
    if (!current) return false;
    current.count -= 1;
    if (current.count <= 0) {
        presence.delete(key);
        return true;
    }
    presence.set(key, current);
    return false;
}

function employeePresencePayload(user, availability) {
    return {
        employeeId: user.id,
        employeeCode: user.employeeId,
        name: user.name,
        organizationId: user.organizationId,
        branchId: user.branchId,
        availability
    };
}

function emitPresence(user, event, availability) {
    if (!io) return;
    const payload = employeePresencePayload(user, availability);
    if (['super_admin', 'org_admin'].includes(user.role) && user.organizationId) {
        io.to(roomForOrganization(user.organizationId)).emit(event, payload);
    } else if (user.branchId) {
        io.to(roomForBranch(user.branchId)).emit(event, payload);
    }
}

// Force-closes every socket opened by an account that is no longer allowed to
// stay connected. Returns the number of sockets closed.
async function revalidateConnections() {
    if (!io) return 0;
    const sockets = [...io.sockets.sockets.values()];
    const ids = [...new Set(sockets.map((socket) => socket.data.user && socket.data.user.id).filter(Boolean))];
    if (!ids.length) return 0;

    const employees = await Employee.find({ _id: { $in: ids } }).select('isActive organizationId').lean();
    const byId = new Map(employees.map((employee) => [String(employee._id), employee]));

    let closed = 0;
    for (const socket of sockets) {
        const user = socket.data.user;
        if (!user) continue;
        const employee = byId.get(user.id);
        const storedOrg = employee && employee.organizationId ? String(employee.organizationId) : null;
        if (!employee || employee.isActive === false || storedOrg !== user.organizationId) {
            socket.emit('session:revoked', { code: employee ? 'ACCOUNT_INACTIVE' : 'INVALID_TOKEN' });
            socket.disconnect(true);
            closed += 1;
        }
    }
    return closed;
}

function installPresence(socket) {
    const user = socket.data.user;
    const becameOnline = addPresence(user);
    socket.join(roomForEmployee(user.id));
    if (user.organizationId && ['org_admin'].includes(user.role)) socket.join(roomForOrganization(user.organizationId));
    // Branch managers receive branch-wide events. Employees receive only
    // events addressed to their employee room, preventing peer data leaks.
    if (user.branchId && user.role === 'branch_manager') socket.join(roomForBranch(user.branchId));
    if (becameOnline) emitPresence(user, 'employee:online', 'online');

    socket.onAny(() => {
        socket.data.lastSeenAt = Date.now();
    });

    socket.on('availability:set', (value, callback) => {
        socket.data.lastSeenAt = Date.now();
        const next = typeof value === 'string' ? value.toLowerCase() : '';
        if (!availabilityValues.has(next)) {
            if (typeof callback === 'function') callback({ ok: false, code: 'INVALID_AVAILABILITY' });
            return;
        }
        socket.data.availability = next;
        const current = presence.get(presenceKey(user));
        if (current) current.availability = next;
        emitPresence(user, 'employee:availability_changed', employeePresencePayload(user, next));
        if (typeof callback === 'function') callback({ ok: true });
    });

    socket.on('workspace:join', async (organizationId, callback) => {
        socket.data.lastSeenAt = Date.now();
        if (user.role !== 'super_admin' || typeof organizationId !== 'string' || !/^[a-f\d]{24}$/i.test(organizationId)) {
            if (typeof callback === 'function') callback({ ok: false, code: 'ROOM_FORBIDDEN' });
            return;
        }
        const organization = await Organization.findOne({ _id: organizationId, isActive: true }).lean();
        if (!organization) {
            if (typeof callback === 'function') callback({ ok: false, code: 'ORGANIZATION_NOT_FOUND' });
            return;
        }
        socket.join(roomForOrganization(organization._id));
        if (typeof callback === 'function') callback({ ok: true });
    });

    socket.on('workspace:leave', (organizationId, callback) => {
        socket.data.lastSeenAt = Date.now();
        if (user.role !== 'super_admin' || typeof organizationId !== 'string' || !/^[a-f\d]{24}$/i.test(organizationId)) {
            if (typeof callback === 'function') callback({ ok: false, code: 'ROOM_FORBIDDEN' });
            return;
        }
        socket.leave(roomForOrganization(organizationId));
        if (typeof callback === 'function') callback({ ok: true });
    });

    socket.on('disconnect', () => {
        if (removePresence(user)) {
            emitPresence(user, 'employee:offline', 'offline');
        }
    });
}

function initialize(server, options = {}) {
    if (io) return io;
    const { Server } = require('socket.io');
    io = new Server(server, {
        cors: {
            origin: options.corsOrigins && options.corsOrigins.length ? options.corsOrigins : true,
            methods: ['GET', 'POST']
        },
        transports: ['websocket', 'polling'],
        pingInterval: 25000,
        pingTimeout: 20000,
        maxHttpBufferSize: 100 * 1024
    });

    io.use(authenticateSocket);
    io.on('connection', (socket) => {
        installPresence(socket);
        logger.info('Authenticated realtime connection opened', {
            employeeId: socket.data.user.employeeId,
            socketId: socket.id
        });
        socket.on('disconnect', (reason) => {
            logger.info('Realtime connection closed', {
                employeeId: socket.data.user.employeeId,
                socketId: socket.id,
                reason
            });
        });
    });

    const sweepInterval = setInterval(() => {
        const now = Date.now();
        for (const socket of io.sockets.sockets.values()) {
            if (now - (socket.data.lastSeenAt || now) > STALE_AFTER_MS) {
                socket.disconnect(true);
            }
        }
        revalidateConnections().catch((error) => {
            logger.error('Realtime session revalidation failed', { message: error.message });
        });
    }, REVALIDATION_INTERVAL_MS);
    sweepInterval.unref();
    io.once('close', () => clearInterval(sweepInterval));
    return io;
}

function getIO() { return io; }

function emitScoped(event, { organizationId, branchId, employeeId, payload }) {
    if (!io || !organizationId) return false;
    const rooms = new Set([roomForOrganization(organizationId)]);
    if (branchId) rooms.add(roomForBranch(branchId));
    if (employeeId) rooms.add(roomForEmployee(employeeId));
    // Socket.IO unions rooms in a chained broadcast, so a socket joined to
    // multiple scopes receives one event rather than one copy per room.
    let broadcast = io.to([...rooms][0]);
    for (const room of [...rooms].slice(1)) broadcast = broadcast.to(room);
    broadcast.emit(event, payload);
    return true;
}

async function close() {
    if (!io) return;
    const current = io;
    io = null;
    presence.clear();
    await current.close();
}

module.exports = {
    initialize,
    getIO,
    close,
    emitScoped,
    revalidateConnections,
    roomForOrganization,
    roomForBranch,
    roomForEmployee,
    availabilityValues
};
