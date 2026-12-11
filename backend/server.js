const mongoose = require('mongoose');
require('dotenv').config();

const createApp = require('./app');
const logger = require('./utils/logger');
const realtime = require('./services/realtime');
const followUpReminders = require('./services/followUpReminders');
const {
    assertConfig,
    describeMongoTarget,
    mongoErrorHint
} = require('./config/env');

async function startServer() {
    let config;

    try {
        // Missing or weak settings stop the process here, with a clear list.
        config = assertConfig();
    } catch (error) {
        logger.error(error.message, { type: error.name });
        process.exit(1);
    }

    const target = describeMongoTarget(config.mongodbUri);
    logger.info(`Connecting to MongoDB at ${target}`);

    try {
        await mongoose.connect(config.mongodbUri, {
            serverSelectionTimeoutMS: 10000,
            connectTimeoutMS: 10000
        });
    } catch (error) {
        logger.error(`MongoDB connection failed for ${target}`, {
            message: error.message,
            hint: mongoErrorHint(error)
        });
        // Do not start the API without a database.
        process.exit(1);
    }

    logger.info(`MongoDB connected (${mongoose.connection.name})`);

    mongoose.connection.on('disconnected', () => {
        logger.warn('MongoDB disconnected');
    });

    mongoose.connection.on('reconnected', () => {
        logger.info('MongoDB reconnected');
    });

    const app = createApp({ config });
    const server = require('http').createServer(app);
    realtime.initialize(server, { corsOrigins: config.corsOrigins });
    followUpReminders.start();
    server.listen(config.port, config.host, () => {
        logger.info(`Server running at http://${config.host}:${config.port}`);
    });

    // Stop accepting new requests, then close the database cleanly.
    const shutdown = async (signal) => {
        logger.info(`Received ${signal}, shutting down`);
        followUpReminders.stop();
        await realtime.close();
        server.close(async () => {
            await mongoose.disconnect();
            process.exit(0);
        });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer();
