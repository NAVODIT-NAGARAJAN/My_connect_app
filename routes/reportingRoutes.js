const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const allowRoles = require('../middleware/roleMiddleware');
const asyncHandler = require('../utils/asyncHandler');
const { buildOverviewReport } = require('../services/reporting');

const router = express.Router();
router.use(authMiddleware);

router.get(
    '/overview',
    allowRoles('super_admin', 'org_admin', 'branch_manager', 'employee'),
    asyncHandler(async (req, res) => {
        const report = await buildOverviewReport({ user: req.user, query: req.query });
        res.json({ report });
    })
);

module.exports = router;
