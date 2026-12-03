const express = require('express');
const { getSummaryReport } = require('../controllers/reportsController');
const { authMiddleware } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authMiddleware);

router.get('/summary', getSummaryReport);

module.exports = router;
