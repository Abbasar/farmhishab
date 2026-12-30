const express = require('express');
const router = express.Router();
const {
  getCashboxes,
  createCashbox,
  updateCashbox,
  deleteCashbox,
} = require('../controllers/cashboxController');
const { protect, requireActiveSubscription } = require('../middleware/authMiddleware');

router.use(protect);
router.use(requireActiveSubscription);

router.route('/').get(getCashboxes).post(createCashbox);
router.route('/:id').put(updateCashbox).delete(deleteCashbox);

module.exports = router;
