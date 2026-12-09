// Role gate. Use after authMiddleware, which loads the current role from the
// database, so a stale token cannot keep a revoked role alive.
function allowRoles(...allowedRoles) {
    return (req, res, next) => {
        if (!req.user || !allowedRoles.includes(req.user.role)) {
            return res.status(403).json({
                message: 'Access denied. You do not have permission.',
                code: 'FORBIDDEN'
            });
        }

        return next();
    };
}

module.exports = allowRoles;
