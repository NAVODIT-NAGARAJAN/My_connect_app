// Minimal structured logger. Keeps console output consistent and makes it
// possible to swap in pino/winston later without touching route code.
function write(level, message, meta) {
    const entry = {
        level,
        message,
        time: new Date().toISOString()
    };

    if (meta && Object.keys(meta).length > 0) {
        entry.meta = meta;
    }

    const line = JSON.stringify(entry);

    if (level === 'error') {
        console.error(line);
    } else if (level === 'warn') {
        console.warn(line);
    } else {
        console.log(line);
    }
}

module.exports = {
    info: (message, meta) => write('info', message, meta),
    warn: (message, meta) => write('warn', message, meta),
    error: (message, meta) => write('error', message, meta)
};
