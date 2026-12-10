// Manual smoke check: the production app should serve the built frontend
// at `/`, fall back to index.html for SPA routes, and still return JSON
// 404 for unknown API paths. Run after `npm run build --prefix frontend`.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'integration-test-secret-that-is-long-enough';

const createApp = require('../app');

async function main() {
    const server = createApp().listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    const base = `http://127.0.0.1:${server.address().port}`;
    try {
        const root = await fetch(`${base}/`);
        const rootText = await root.text();
        const spa = await fetch(`${base}/call-logs`);
        const api = await fetch(`${base}/api/does-not-exist`);
        const apiText = await api.text();
        console.log(`GET / -> ${root.status}, has root div: ${rootText.includes('<div id="root"')}`);
        console.log(`GET /call-logs -> ${spa.status}`);
        console.log(`GET /api/does-not-exist -> ${api.status}: ${apiText.slice(0, 80)}`);
        const ok = root.status === 200 && spa.status === 200 && api.status === 404;
        console.log(ok ? 'SMOKE OK' : 'SMOKE FAILED');
        process.exitCode = ok ? 0 : 1;
    } finally {
        server.close();
    }
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});
