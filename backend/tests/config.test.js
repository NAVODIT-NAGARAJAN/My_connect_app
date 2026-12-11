const test = require('node:test');
const assert = require('node:assert/strict');

const {
    getConfig,
    assertConfig,
    describeMongoTarget,
    mongoErrorHint
} = require('../config/env');

const BASE = {
    NODE_ENV: 'development',
    MONGODB_URI: 'mongodb://127.0.0.1:27017/myconnect',
    JWT_SECRET: 'short-dev-secret'
};

test('defaults are applied for optional settings', () => {
    const config = getConfig(BASE);

    assert.equal(config.port, 3000);
    assert.equal(config.host, '127.0.0.1');
    assert.equal(config.jwtExpiresIn, '1d');
    assert.equal(config.jwtIssuer, 'myconnect-api');
    assert.equal(config.loginRateLimitMax, 10);
    assert.deepEqual(config.corsOrigins, []);
});

test('host can be configured for a LAN-reachable development server', () => {
    assert.equal(getConfig({ ...BASE, HOST: '0.0.0.0' }).host, '0.0.0.0');
});

test('missing database URI stops startup with a clear message', () => {
    assert.throws(
        () => assertConfig({ ...BASE, MONGODB_URI: '' }),
        /MONGODB_URI is not set/
    );
});

test('a non-Mongo URI is rejected', () => {
    assert.throws(
        () => assertConfig({ ...BASE, MONGODB_URI: 'postgres://host/db' }),
        /must start with mongodb/
    );
});

test('missing JWT secret stops startup', () => {
    assert.throws(
        () => assertConfig({ ...BASE, JWT_SECRET: '' }),
        /JWT_SECRET is not set/
    );
});

test('production requires a long secret and an explicit CORS list', () => {
    assert.throws(
        () =>
            assertConfig({
                ...BASE,
                NODE_ENV: 'production',
                JWT_SECRET: 'too-short',
                CORS_ORIGINS: ''
            }),
        /at least 32 characters/
    );

    assert.throws(
        () =>
            assertConfig({
                ...BASE,
                NODE_ENV: 'production',
                JWT_SECRET: 'x'.repeat(48),
                CORS_ORIGINS: ''
            }),
        /CORS_ORIGINS is required/
    );

    assert.doesNotThrow(() =>
        assertConfig({
            ...BASE,
            NODE_ENV: 'production',
            JWT_SECRET: 'x'.repeat(48),
            CORS_ORIGINS: 'https://app.example.com'
        })
    );
});

test('wildcard CORS is rejected', () => {
    assert.throws(
        () => assertConfig({ ...BASE, CORS_ORIGINS: '*' }),
        /must list origins/
    );
});

test('database target description hides credentials', () => {
    const described = describeMongoTarget(
        'mongodb+srv://user:secret@cluster.example.net/myconnect'
    );

    assert.equal(described, 'mongodb+srv://cluster.example.net/myconnect');
    assert.ok(!described.includes('secret'));
});

test('connection hints name the likely cause', () => {
    assert.match(
        mongoErrorHint(
            new Error("Could not connect to any servers in your MongoDB Atlas cluster. One common reason is that you're trying to access the database from an IP that isn't whitelisted.")
        ),
        /Network Access/
    );
    assert.match(mongoErrorHint(new Error('getaddrinfo ENOTFOUND bad.host')), /resolved/);
    assert.match(mongoErrorHint(new Error('connect ECONNREFUSED 127.0.0.1:27017')), /not running|No MongoDB/);
});
