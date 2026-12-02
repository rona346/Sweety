const express = require('express');
const {
  createReading,
  getReadings,
  updateReading,
  deleteReading,
} = require('../controllers/readingsController');
const { authMiddleware } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authMiddleware);

router.post('/', createReading);
router.get('/', getReadings);
router.put('/:id', updateReading);
router.patch('/:id', updateReading);
router.delete('/:id', deleteReading);

module.exports = router;
