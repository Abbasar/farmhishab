const express = require('express');
const router = express.Router();
const {
  getAnimals,
  getAnimalById,
  createAnimal,
  updateAnimal,
  deleteAnimal,
  addVaccination,
  updateVaccination,
  deleteVaccination,
  addMilkRecord,
  updateMilkRecord,
  deleteMilkRecord,
  addEggRecord,
  updateEggRecord,
  deleteEggRecord,
} = require('../controllers/animalController');
const { protect, requireActiveSubscription } = require('../middleware/authMiddleware');

router.use(protect);
router.use(requireActiveSubscription);

router.route('/').get(getAnimals).post(createAnimal);

router
  .route('/:id')
  .get(getAnimalById)
  .put(updateAnimal)
  .delete(deleteAnimal);

router.post('/:id/vaccinations', addVaccination);
router.route('/:id/vaccinations/:recordId').put(updateVaccination).delete(deleteVaccination);

router.post('/:id/milk', addMilkRecord);
router.route('/:id/milk/:recordId').put(updateMilkRecord).delete(deleteMilkRecord);

router.post('/:id/eggs', addEggRecord);
router.route('/:id/eggs/:recordId').put(updateEggRecord).delete(deleteEggRecord);

module.exports = router;
