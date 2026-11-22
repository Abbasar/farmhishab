const express = require('express');
const router = express.Router();
const {
  getAnimals,
  getAnimalById,
  createAnimal,
  updateAnimal,
  deleteAnimal,
  addVaccination,
  addMilkRecord,
} = require('../controllers/animalController');
const { protect } = require('../middleware/authMiddleware');

router.use(protect); // Protect all animal routes

router.route('/').get(getAnimals).post(createAnimal);

router
  .route('/:id')
  .get(getAnimalById)
  .put(updateAnimal)
  .delete(deleteAnimal);

router.post('/:id/vaccinations', addVaccination);
router.post('/:id/milk', addMilkRecord);

module.exports = router;
