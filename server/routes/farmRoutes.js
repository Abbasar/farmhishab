const express = require('express');
const router = express.Router();
const { getFarms, createFarm, renewFarm, updateFarm, deleteFarm } = require('../controllers/farmController');
const { protect } = require('../middleware/authMiddleware');

router.use(protect);

router.route('/').get(getFarms).post(createFarm);
router.post('/:id/renew', renewFarm);
router.route('/:id').put(updateFarm).delete(deleteFarm);

module.exports = router;
