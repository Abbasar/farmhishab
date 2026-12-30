const express = require('express');
const router = express.Router();
const {
  getInventory,
  getInventoryById,
  createInventory,
  updateInventory,
  deleteInventory,
  adjustStock,
} = require('../controllers/inventoryController');
const { protect, requireActiveSubscription } = require('../middleware/authMiddleware');

router.use(protect);
router.use(requireActiveSubscription);

router.route('/').get(getInventory).post(createInventory);

router
  .route('/:id')
  .get(getInventoryById)
  .put(updateInventory)
  .delete(deleteInventory);

router.patch('/:id/stock', adjustStock);

module.exports = router;
