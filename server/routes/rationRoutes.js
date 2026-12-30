const express = require('express');
const router = express.Router();
const {
  calculateRation,
  getRations,
  getRationById,
  createRation,
  updateRation,
  deleteRation,
} = require('../controllers/rationController');
const { protect, requireActiveSubscription } = require('../middleware/authMiddleware');

router.use(protect);
router.use(requireActiveSubscription);

router.post('/calculate', calculateRation);
router.route('/').get(getRations).post(createRation);
router.route('/:id').get(getRationById).put(updateRation).delete(deleteRation);

module.exports = router;
