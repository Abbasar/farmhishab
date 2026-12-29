const { getPool } = require('../config/db');

async function attachSubRecords(pool, animals) {
  if (!animals.length) return [];
  const ids = animals.map((a) => a.id);

  const [vacs] = await pool.query(
    'SELECT * FROM vaccinations WHERE animalId IN (?) ORDER BY dateAdministered DESC',
    [ids]
  );
  const [milks] = await pool.query(
    'SELECT * FROM milk_records WHERE animalId IN (?) ORDER BY date DESC',
    [ids]
  );

  const vacMap = {};
  for (const v of vacs) {
    if (!vacMap[v.animalId]) vacMap[v.animalId] = [];
    vacMap[v.animalId].push({ ...v, _id: String(v.id) });
  }

  const milkMap = {};
  for (const m of milks) {
    if (!milkMap[m.animalId]) milkMap[m.animalId] = [];
    milkMap[m.animalId].push({ ...m, _id: String(m.id) });
  }

  return animals.map((a) => ({
    ...a,
    _id: String(a.id),
    vaccinationHistory: vacMap[a.id] || [],
    milkProduction: milkMap[a.id] || [],
  }));
}

// @desc    Get all livestock animals for authenticated owner
// @route   GET /api/animals
// @access  Private
exports.getAnimals = async (req, res, next) => {
  try {
    const pool = getPool();
    const { species, healthStatus, stage, search } = req.query;

    let sql = 'SELECT * FROM animals WHERE ownerId = ?';
    const params = [req.user.id];

    if (species && species !== 'all') {
      sql += ' AND species = ?';
      params.push(species.toLowerCase());
    }
    if (healthStatus && healthStatus !== 'all') {
      sql += ' AND healthStatus = ?';
      params.push(healthStatus);
    }
    if (stage && stage !== 'all') {
      sql += ' AND stage = ?';
      params.push(stage);
    }
    if (search) {
      sql += ' AND (tagId LIKE ? OR name LIKE ? OR breed LIKE ?)';
      const like = `%${search}%`;
      params.push(like, like, like);
    }

    sql += ' ORDER BY updatedAt DESC';

    const [rows] = await pool.query(sql, params);
    const enriched = await attachSubRecords(pool, rows);

    res.status(200).json({
      success: true,
      count: enriched.length,
      data: enriched,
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
    const pool = getPool();
    const [rows] = await pool.query(
      'SELECT * FROM animals WHERE id = ? AND ownerId = ?',
      [req.params.id, req.user.id]
    );

    if (!rows.length) {
      return res.status(404).json({
        success: false,
        message: 'Animal not found',
      });
    }

    const [enriched] = await attachSubRecords(pool, rows);
    res.status(200).json({
      success: true,
      data: enriched,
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
    const pool = getPool();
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

    const cleanTag = tagId.trim();
    const [existing] = await pool.query(
      'SELECT id FROM animals WHERE ownerId = ? AND tagId = ?',
      [req.user.id, cleanTag]
    );

    if (existing.length > 0) {
      return res.status(400).json({
        success: false,
        message: `An animal with Tag ID "${tagId}" already exists on your farm`,
      });
    }

    const [result] = await pool.query(
      `INSERT INTO animals (ownerId, tagId, name, species, breed, gender, ageMonths, weight, healthStatus, stage, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        cleanTag,
        name || '',
        (species || 'cow').toLowerCase(),
        breed || 'Crossbreed',
        gender || 'female',
        Number(ageMonths) || 0,
        Number(weight) || 0,
        healthStatus || 'healthy',
        stage || 'milking',
        notes || '',
      ]
    );

    const [rows] = await pool.query('SELECT * FROM animals WHERE id = ?', [result.insertId]);
    const [enriched] = await attachSubRecords(pool, rows);

    res.status(201).json({
      success: true,
      data: enriched,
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
    const pool = getPool();
    const [existingRows] = await pool.query(
      'SELECT * FROM animals WHERE id = ? AND ownerId = ?',
      [req.params.id, req.user.id]
    );

    if (!existingRows.length) {
      return res.status(404).json({
        success: false,
        message: 'Animal not found',
      });
    }

    const existing = existingRows[0];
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

    if (tagId && tagId.trim() !== existing.tagId) {
      const [dup] = await pool.query(
        'SELECT id FROM animals WHERE ownerId = ? AND tagId = ? AND id != ?',
        [req.user.id, tagId.trim(), existing.id]
      );
      if (dup.length > 0) {
        return res.status(400).json({
          success: false,
          message: `Tag ID "${tagId}" is already used by another animal`,
        });
      }
    }

    await pool.query(
      `UPDATE animals SET
        tagId = COALESCE(?, tagId),
        name = COALESCE(?, name),
        species = COALESCE(?, species),
        breed = COALESCE(?, breed),
        gender = COALESCE(?, gender),
        ageMonths = COALESCE(?, ageMonths),
        weight = COALESCE(?, weight),
        healthStatus = COALESCE(?, healthStatus),
        stage = COALESCE(?, stage),
        notes = COALESCE(?, notes)
       WHERE id = ? AND ownerId = ?`,
      [
        tagId ? tagId.trim() : null,
        name !== undefined ? name : null,
        species ? species.toLowerCase() : null,
        breed !== undefined ? breed : null,
        gender || null,
        ageMonths !== undefined ? Number(ageMonths) : null,
        weight !== undefined ? Number(weight) : null,
        healthStatus || null,
        stage || null,
        notes !== undefined ? notes : null,
        req.params.id,
        req.user.id,
      ]
    );

    const [rows] = await pool.query('SELECT * FROM animals WHERE id = ?', [req.params.id]);
    const [enriched] = await attachSubRecords(pool, rows);

    res.status(200).json({
      success: true,
      data: enriched,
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
    const pool = getPool();
    const [result] = await pool.query(
      'DELETE FROM animals WHERE id = ? AND ownerId = ?',
      [req.params.id, req.user.id]
    );

    if (result.affectedRows === 0) {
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
    const pool = getPool();
    const [rows] = await pool.query(
      'SELECT * FROM animals WHERE id = ? AND ownerId = ?',
      [req.params.id, req.user.id]
    );

    if (!rows.length) {
      return res.status(404).json({
        success: false,
        message: 'Animal not found',
      });
    }

    const { vaccineName, dateAdministered, nextDueDate, administeredBy, batchNumber, notes } =
      req.body;

    await pool.query(
      `INSERT INTO vaccinations (animalId, vaccineName, dateAdministered, nextDueDate, administeredBy, batchNumber, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        req.params.id,
        vaccineName,
        dateAdministered ? new Date(dateAdministered) : new Date(),
        nextDueDate ? new Date(nextDueDate) : null,
        administeredBy || 'Veterinarian',
        batchNumber || '',
        notes || '',
      ]
    );

    const [updated] = await pool.query('SELECT * FROM animals WHERE id = ?', [req.params.id]);
    const [enriched] = await attachSubRecords(pool, updated);

    res.status(201).json({
      success: true,
      data: enriched,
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
    const pool = getPool();
    const [rows] = await pool.query(
      'SELECT * FROM animals WHERE id = ? AND ownerId = ?',
      [req.params.id, req.user.id]
    );

    if (!rows.length) {
      return res.status(404).json({
        success: false,
        message: 'Animal not found',
      });
    }

    const { date, morningYield, eveningYield, fatPercentage, notes } = req.body;
    const morning = Number(morningYield) || 0;
    const evening = Number(eveningYield) || 0;
    const totalYield = Number((morning + evening).toFixed(2));

    await pool.query(
      `INSERT INTO milk_records (animalId, date, morningYield, eveningYield, totalYield, fatPercentage, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        req.params.id,
        date ? new Date(date) : new Date(),
        morning,
        evening,
        totalYield,
        Number(fatPercentage) || 4.0,
        notes || '',
      ]
    );

    const [updated] = await pool.query('SELECT * FROM animals WHERE id = ?', [req.params.id]);
    const [enriched] = await attachSubRecords(pool, updated);

    res.status(201).json({
      success: true,
      data: enriched,
    });
  } catch (error) {
    next(error);
  }
};
