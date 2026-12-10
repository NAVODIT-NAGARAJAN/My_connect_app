// Wraps an async route handler so rejected promises reach the error handler.
// Express 4 does not forward async rejections by itself.
function asyncHandler(handler) {
    return function wrapped(req, res, next) {
        Promise.resolve(handler(req, res, next)).catch(next);
    };
}

module.exports = asyncHandler;
