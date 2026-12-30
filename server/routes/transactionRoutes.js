const express = require('express');
const router = express.Router();
const {
  getTransactions,
  getTransactionById,
  createTransaction,
  updateTransaction,
  deleteTransaction,
  getFinancialSummary,
} = require('../controllers/transactionController');
const { protect, requireActiveSubscription } = require('../middleware/authMiddleware');

router.use(protect);
router.use(requireActiveSubscription);

router.get('/summary', getFinancialSummary);
router.route('/').get(getTransactions).post(createTransaction);
router
  .route('/:id')
  .get(getTransactionById)
  .put(updateTransaction)
  .delete(deleteTransaction);

module.exports = router;
