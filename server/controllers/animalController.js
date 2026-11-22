const Animal = require('../models/Animal');

// @desc    Get all livestock animals for authenticated owner
// @route   GET /api/animals
// @access  Private
exports.getAnimals = async (req, res, next) => {
  try {
    const { species, healthStatus, stage, search } = req.query;
    let query = { owner: req.user.id };

    if (species && species !== 'all') {
      query.species = species.toLowerCase();
    }
    if (healthStatus && healthStatus !== 'all') {
      query.healthStatus = healthStatus;
    }
    if (stage && stage !== 'all') {
      query.stage = stage;
    }
    if (search) {
      query.$or = [
        { tagId: { $regex: search, $options: 'i' } },
        { name: { $regex: search, $options: 'i' } },
        { breed: { $regex: search, $options: 'i' } },
      ];
    }

    const animals = await Animal.find(query).sort({ updatedAt: -1 });

    res.status(200).json({
      success: true,
      count: animals.length,
      data: animals,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single animal by ID
// @route   GET /api/animals/:id
// @access  Private
exports.getAnimalById = async (req, res, next) => {
  try {
    const animal = await Animal.findOne({
      _id: req.params.id,
      owner: req.user.id,
    });

    if (!animal) {
      return res.status(404).json({
        success: false,
        message: 'Animal not found',
      });
    }

    res.status(200).json({
      success: true,
      data: animal,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create new animal
// @route   POST /api/animals
// @access  Private
exports.createAnimal = async (req, res, next) => {
  try {
    const {
      tagId,
      name,
      species,
      breed,
      gender,
      ageMonths,
      weight,
      healthStatus,
      stage,
      notes,
    } = req.body;

    // Check duplicate tag ID for this farm owner
    const existing = await Animal.findOne({
      owner: req.user.id,
      tagId: tagId.trim(),
    });

    if (existing) {
      return res.status(400).json({
        success: false,
        message: `An animal with Tag ID "${tagId}" already exists on your farm`,
      });
    }

    const animal = await Animal.create({
      owner: req.user.id,
      tagId: tagId.trim(),
      name: name || '',
      species: species || 'cow',
      breed: breed || 'Crossbreed',
      gender: gender || 'female',
      ageMonths: Number(ageMonths),
      weight: Number(weight),
      healthStatus: healthStatus || 'healthy',
      stage: stage || 'milking',
      notes: notes || '',
    });

    res.status(201).json({
      success: true,
      data: animal,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update animal
// @route   PUT /api/animals/:id
// @access  Private
exports.updateAnimal = async (req, res, next) => {
  try {
    let animal = await Animal.findOne({
      _id: req.params.id,
      owner: req.user.id,
    });

    if (!animal) {
      return res.status(404).json({
        success: false,
        message: 'Animal not found',
      });
    }

    // Check if new tagId collides with another animal
    if (req.body.tagId && req.body.tagId !== animal.tagId) {
      const duplicate = await Animal.findOne({
        owner: req.user.id,
        tagId: req.body.tagId.trim(),
        _id: { $ne: animal._id },
      });
      if (duplicate) {
        return res.status(400).json({
          success: false,
          message: `Tag ID "${req.body.tagId}" is already used by another animal`,
        });
      }
    }

    animal = await Animal.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });

    res.status(200).json({
      success: true,
      data: animal,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete animal
// @route   DELETE /api/animals/:id
// @access  Private
exports.deleteAnimal = async (req, res, next) => {
  try {
    const animal = await Animal.findOneAndDelete({
      _id: req.params.id,
      owner: req.user.id,
    });

    if (!animal) {
      return res.status(404).json({
        success: false,
        message: 'Animal not found',
      });
    }

    res.status(200).json({
      success: true,
      message: 'Animal deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Add vaccination record to animal
// @route   POST /api/animals/:id/vaccinations
// @access  Private
exports.addVaccination = async (req, res, next) => {
  try {
    const animal = await Animal.findOne({
      _id: req.params.id,
      owner: req.user.id,
    });

    if (!animal) {
      return res.status(404).json({
        success: false,
        message: 'Animal not found',
      });
    }

    const { vaccineName, dateAdministered, nextDueDate, administeredBy, batchNumber, notes } =
      req.body;

    animal.vaccinationHistory.unshift({
      vaccineName,
      dateAdministered: dateAdministered || new Date(),
      nextDueDate: nextDueDate || null,
      administeredBy: administeredBy || 'Veterinarian',
      batchNumber: batchNumber || '',
      notes: notes || '',
    });

    await animal.save();

    res.status(201).json({
      success: true,
      data: animal,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Add daily milk production record
// @route   POST /api/animals/:id/milk
// @access  Private
exports.addMilkRecord = async (req, res, next) => {
  try {
    const animal = await Animal.findOne({
      _id: req.params.id,
      owner: req.user.id,
    });

    if (!animal) {
      return res.status(404).json({
        success: false,
        message: 'Animal not found',
      });
    }

    const { date, morningYield, eveningYield, fatPercentage, notes } = req.body;
    const morning = Number(morningYield) || 0;
    const evening = Number(eveningYield) || 0;
    const totalYield = morning + evening;

    animal.milkProduction.unshift({
      date: date ? new Date(date) : new Date(),
      morningYield: morning,
      eveningYield: evening,
      totalYield,
      fatPercentage: Number(fatPercentage) || 4.0,
      notes: notes || '',
    });

    await animal.save();

    res.status(201).json({
      success: true,
      data: animal,
    });
  } catch (error) {
    next(error);
  }
};
