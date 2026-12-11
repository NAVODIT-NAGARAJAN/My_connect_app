const express = require('express');
const mongoose = require('mongoose');
const authMiddleware = require('../middleware/authMiddleware');
const allowRoles = require('../middleware/roleMiddleware');
const asyncHandler = require('../utils/asyncHandler');
const { getStatus } = require('../services/followUpReminders');
const realtime = require('../services/realtime');
const recordingStorage = require('../services/recordingStorage');
const { getConfig } = require('../config/env');

const router = express.Router();
router.use(authMiddleware);

function databaseState() {
    const states = ['disconnected', 'connected', 'connecting', 'disconnecting'];
    return states[mongoose.connection.readyState] || 'unknown';
}

router.get(
    '/status',
    allowRoles('super_admin', 'org_admin'),
    asyncHandler(async (req, res) => {
        const config = getConfig();
        const database = databaseState();
        let realtimeConnections = 0;
        try {
            const io = realtime.getIO && realtime.getIO();
            if (io && io.sockets && io.sockets.sockets) {
                realtimeConnections = io.sockets.sockets.size;
            }
        } catch (error) {
            realtimeConnections = 0;
        }

        res.json({
            status: database === 'connected' ? 'ok' : 'degraded',
            database,
            uptimeSeconds: Math.round(process.uptime()),
            memory: {
                rssMb: Math.round(process.memoryUsage().rss / 1024 / 1024),
                heapUsedMb: Math.round(process.memoryUsage().heapUsed / 1024 / 1024)
            },
            realtime: { connections: realtimeConnections },
            jobs: { followUpReminders: getStatus() },
            recordingStorage: {
                signedConfigured: recordingStorage.isConfigured(config),
                publicBaseConfigured: Boolean(recordingStorage.publicBaseUrl(config))
            },
            generatedAt: new Date().toISOString()
        });
    })
);

module.exports = router;
