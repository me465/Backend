const express = require('express');
const router = express.Router();
const { getAlerts } = require('../controllers/alertController');
const { authMiddleware } = require('../middleware/auth');

router.use(authMiddleware);

router.get('/', getAlerts);

module.exports = router;
