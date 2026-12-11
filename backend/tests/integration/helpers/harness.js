// Starts a real MongoDB (mongodb-memory-server runs an actual mongod binary),
// a real Express server on an ephemeral port, and exposes a small fetch client.
// Nothing here is mocked: requests go over HTTP and data goes to MongoDB.
const path = require('path');
const { execFile } = require('child_process');
const { promisify } = require('util');

const execFileAsync = promisify(execFile);

// backend/tests/integration/helpers -> repo root is four levels up.
const ROOT = path.resolve(__dirname, '../../../..');

const TEST_PASSWORD = 'Passw0rd!123';
const SUPER_ADMIN_PASSWORD = 'SuperAdmin!123';

function setTestEnvironment() {
    process.env.NODE_ENV = 'test';
    process.env.JWT_SECRET = 'integration-test-secret-that-is-long-enough';
    process.env.JWT_ISSUER = 'myconnect-api';
    process.env.JWT_AUDIENCE = 'myconnect-client';
    process.env.CORS_ORIGINS = 'http://allowed.example';
    process.env.LOGIN_RATE_LIMIT_MAX = '1000';
    process.env.LOGIN_RATE_LIMIT_WINDOW_MS = '60000';
    process.env.TRUST_PROXY = 'false';
}

async function startHarness() {
    setTestEnvironment();

    const { MongoMemoryServer } = require('mongodb-memory-server');
    const mongoose = require('mongoose');

    const mongo = await MongoMemoryServer.create({
        instance: { dbName: 'myconnect_e2e' }
    });

    const uri = mongo.getUri('myconnect_e2e');
    process.env.MONGODB_URI = uri;

    await mongoose.connect(uri);

    const createApp = require('../../../app');
    const { getConfig } = require('../../../config/env');
    const config = getConfig();

    return {
        uri,
        mongoose,
        config,
        mongo,
        createApp,
        password: TEST_PASSWORD
    };
}

async function listen(app) {
    const server = await new Promise((resolve) => {
        const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
    });

    return {
        server,
        baseUrl: `http://127.0.0.1:${server.address().port}`
    };
}

async function stopServer(server) {
    await new Promise((resolve) => server.close(resolve));
}

// Real HTTP request helper.
function makeClient(baseUrl) {
    return async function api(method, urlPath, options = {}) {
        const headers = {};

        if (options.body !== undefined) {
            headers['content-type'] = 'application/json';
        }

        Object.assign(headers, options.headers || {});

        if (options.token) {
            headers.authorization = `Bearer ${options.token}`;
        }

        const response = await fetch(`${baseUrl}${urlPath}`, {
            method,
            headers,
            body: options.body === undefined ? undefined : JSON.stringify(options.body)
        });

        const text = await response.text();
        let body = null;

        try {
            body = text ? JSON.parse(text) : null;
        } catch (error) {
            body = { raw: text };
        }

        return {
            status: response.status,
            headers: response.headers,
            body
        };
    };
}

// Runs a backend script as a real child process against the test database.
async function runScript(script, args = [], env = {}) {
    try {
        const result = await execFileAsync(
            process.execPath,
            [path.join(ROOT, 'backend', script), ...args],
            {
                cwd: path.join(ROOT, 'backend'),
                env: { ...process.env, ...env },
                timeout: 120000
            }
        );

        return {
            code: 0,
            stdout: result.stdout,
            stderr: result.stderr
        };
    } catch (error) {
        return {
            code: error.code === undefined ? 1 : error.code,
            stdout: error.stdout || '',
            stderr: error.stderr || error.message
        };
    }
}

module.exports = {
    ROOT,
    TEST_PASSWORD,
    SUPER_ADMIN_PASSWORD,
    startHarness,
    listen,
    stopServer,
    makeClient,
    runScript
};
