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
  const [eggs] = await pool.query(
    'SELECT * FROM egg_records WHERE animalId IN (?) ORDER BY date DESC',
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

  const eggMap = {};
  for (const e of eggs) {
    if (!eggMap[e.animalId]) eggMap[e.animalId] = [];
    eggMap[e.animalId].push({ ...e, _id: String(e.id) });
  }

  const computeLiveAge = (a) => {
    const base = Number(a.ageMonths) || 0;
    const unit = a.ageUnit || (a.species === 'poultry' ? 'days' : 'months');
    const start = a.ageStartDate
      ? new Date(a.ageStartDate)
      : new Date(a.createdAt || Date.now());
    const startMidnight = new Date(start.getFullYear(), start.getMonth(), start.getDate());
    const now = new Date();
    const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const elapsedDays = Math.max(
      0,
      Math.floor((todayMidnight.getTime() - startMidnight.getTime()) / (1000 * 60 * 60 * 24))
    );

    if (unit === 'days') {
      return { liveAge: base + elapsedDays, liveAgeDaysRemainder: 0, elapsedDays };
    }
    if (unit === 'weeks') {
      const totalDays = base * 7 + elapsedDays;
      return {
        liveAge: Math.floor(totalDays / 7),
        liveAgeDaysRemainder: totalDays % 7,
        elapsedDays,
      };
    }
    const addedMonths = Math.floor(elapsedDays / 30);
    return {
      liveAge: base + addedMonths,
      liveAgeDaysRemainder: elapsedDays % 30,
      elapsedDays,
    };
  };

  return animals.map((a) => {
    const ageInfo = computeLiveAge(a);
    return {
      ...a,
      _id: String(a.id),
      quantity: Number(a.quantity) || 1,
      mortalityCount: Number(a.mortalityCount) || 0,
      liveCount: Math.max(0, (Number(a.quantity) || 1) - (Number(a.mortalityCount) || 0)),
      liveAge: ageInfo.liveAge,
      liveAgeDaysRemainder: ageInfo.liveAgeDaysRemainder,
      elapsedDays: ageInfo.elapsedDays,
      vaccinationHistory: vacMap[a.id] || [],
      milkProduction: milkMap[a.id] || [],
      eggProduction: eggMap[a.id] || [],
    };
  });
}

// @desc    Get all livestock animals / poultry batches for authenticated owner
// @route   GET /api/animals
// @access  Private
exports.getAnimals = async (req, res, next) => {
  try {
    const pool = getPool();
    const { species, healthStatus, stage, search } = req.query;

    let sql = 'SELECT * FROM animals WHERE ownerId = ?';
    const params = [req.user.id];

    if (req.farmId) {
      sql += ' AND farmId = ?';
      params.push(req.farmId);
    }

    const farmSpecies =
      req.activeFarm?.farmType && req.activeFarm.farmType !== 'mixed'
        ? req.activeFarm.farmType.toLowerCase()
        : null;

    if (farmSpecies) {
      sql += ' AND LOWER(species) = ?';
      params.push(farmSpecies);
    } else if (species && species !== 'all') {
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

// @desc    Get single animal or batch by ID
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
        message: 'Animal / Batch not found',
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

// @desc    Create new animal or poultry batch
// @route   POST /api/animals
// @access  Private
exports.createAnimal = async (req, res, next) => {
  try {
    const pool = getPool();
    const {
      tagId,
      name,
      species,
      trackingMode,
      quantity,
      mortalityCount,
      breed,
      gender,
      ageMonths,
      ageUnit,
      weight,
      healthStatus,
      stage,
      notes,
    } = req.body;

    const cleanTag = tagId.trim();
    const [existing] = await pool.query(
      req.farmId
        ? 'SELECT id FROM animals WHERE ownerId = ? AND farmId = ? AND tagId = ?'
        : 'SELECT id FROM animals WHERE ownerId = ? AND tagId = ?',
      req.farmId ? [req.user.id, req.farmId, cleanTag] : [req.user.id, cleanTag]
    );

    if (existing.length > 0) {
      return res.status(400).json({
        success: false,
        message: `An entry with Tag / Batch ID "${tagId}" already exists on this farm`,
      });
    }

    const farmSpecies =
      req.activeFarm?.farmType && req.activeFarm.farmType !== 'mixed'
        ? req.activeFarm.farmType.toLowerCase()
        : null;
    const normalizedSpecies = farmSpecies || (species || 'cow').toLowerCase();
    const isPoultry = normalizedSpecies === 'poultry';
    const resolvedMode = trackingMode || (isPoultry ? 'batch' : 'individual');
    const resolvedQty = resolvedMode === 'batch' ? Math.max(1, Number(quantity) || 1) : 1;
    const resolvedMortality = resolvedMode === 'batch' ? Math.max(0, Number(mortalityCount) || 0) : 0;
    const resolvedAgeUnit = ageUnit || (isPoultry ? 'days' : 'months');

    const [result] = await pool.query(
      `INSERT INTO animals (
        ownerId, farmId, tagId, name, species, trackingMode, quantity, mortalityCount,
        breed, gender, ageMonths, ageUnit, ageStartDate, weight, healthStatus, stage, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        req.farmId || null,
        cleanTag,
        name || '',
        normalizedSpecies,
        resolvedMode,
        resolvedQty,
        resolvedMortality,
        breed || (isPoultry ? 'Broiler / Layer' : 'Crossbreed'),
        gender || (isPoultry ? 'mixed' : 'female'),
        Number(ageMonths) || 0,
        resolvedAgeUnit,
        req.body.ageStartDate ? new Date(req.body.ageStartDate) : new Date(),
        Number(weight) || 0,
        healthStatus || 'healthy',
        stage || (isPoultry ? 'broiler' : 'milking'),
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

// @desc    Update animal or poultry batch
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
        message: 'Animal / Batch not found',
      });
    }

    const existing = existingRows[0];
    const {
      tagId,
      name,
      species,
      trackingMode,
      quantity,
      mortalityCount,
      breed,
      gender,
      ageMonths,
      ageUnit,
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
          message: `Tag / Batch ID "${tagId}" is already used`,
        });
      }
    }

    const shouldResetAgeStart =
      ageMonths !== undefined || ageUnit !== undefined || req.body.ageStartDate !== undefined;
    const newAgeStart = shouldResetAgeStart
      ? req.body.ageStartDate
        ? new Date(req.body.ageStartDate)
        : new Date()
      : null;

    await pool.query(
      `UPDATE animals SET
        tagId = COALESCE(?, tagId),
        name = COALESCE(?, name),
        species = COALESCE(?, species),
        trackingMode = COALESCE(?, trackingMode),
        quantity = COALESCE(?, quantity),
        mortalityCount = COALESCE(?, mortalityCount),
        breed = COALESCE(?, breed),
        gender = COALESCE(?, gender),
        ageMonths = COALESCE(?, ageMonths),
        ageUnit = COALESCE(?, ageUnit),
        ageStartDate = COALESCE(?, ageStartDate),
        weight = COALESCE(?, weight),
        healthStatus = COALESCE(?, healthStatus),
        stage = COALESCE(?, stage),
        notes = COALESCE(?, notes)
       WHERE id = ? AND ownerId = ?`,
      [
        tagId ? tagId.trim() : null,
        name !== undefined ? name : null,
        species ? species.toLowerCase() : null,
        trackingMode || null,
        quantity !== undefined ? Number(quantity) : null,
        mortalityCount !== undefined ? Number(mortalityCount) : null,
        breed !== undefined ? breed : null,
        gender || null,
        ageMonths !== undefined ? Number(ageMonths) : null,
        ageUnit || null,
        newAgeStart,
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

// @desc    Delete animal or batch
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
        message: 'Animal / Batch not found',
      });
    }

    res.status(200).json({
      success: true,
      message: 'Record deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Add vaccination record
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
        message: 'Animal / Batch not found',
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

// @desc    Add daily poultry egg & mortality record
// @route   POST /api/animals/:id/eggs
// @access  Private
exports.addEggRecord = async (req, res, next) => {
  try {
    const pool = getPool();
    const [rows] = await pool.query(
      'SELECT * FROM animals WHERE id = ? AND ownerId = ?',
      [req.params.id, req.user.id]
    );

    if (!rows.length) {
      return res.status(404).json({
        success: false,
        message: 'Poultry batch not found',
      });
    }

    const { date, eggsCollected, damagedEggs, mortalityToday, feedConsumedKg, notes } = req.body;
    const eggs = Math.max(0, Number(eggsCollected) || 0);
    const damaged = Math.max(0, Number(damagedEggs) || 0);
    const mort = Math.max(0, Number(mortalityToday) || 0);
    const feedKg = Math.max(0, Number(feedConsumedKg) || 0);

    await pool.query(
      `INSERT INTO egg_records (animalId, date, eggsCollected, damagedEggs, mortalityToday, feedConsumedKg, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        req.params.id,
        date ? new Date(date) : new Date(),
        eggs,
        damaged,
        mort,
        feedKg,
        notes || '',
      ]
    );

    if (mort > 0) {
      await pool.query(
        'UPDATE animals SET mortalityCount = mortalityCount + ? WHERE id = ?',
        [mort, req.params.id]
      );
    }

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

// @desc    Update vaccination record
// @route   PUT /api/animals/:id/vaccinations/:recordId
// @access  Private
exports.updateVaccination = async (req, res, next) => {
  try {
    const pool = getPool();
    const [rows] = await pool.query(
      'SELECT * FROM animals WHERE id = ? AND ownerId = ?',
      [req.params.id, req.user.id]
    );
    if (!rows.length) {
      return res.status(404).json({ success: false, message: 'Animal / Batch not found' });
    }

    const { vaccineName, dateAdministered, nextDueDate, administeredBy, batchNumber, notes } =
      req.body;

    const [result] = await pool.query(
      `UPDATE vaccinations
       SET vaccineName = ?, dateAdministered = ?, nextDueDate = ?, administeredBy = ?, batchNumber = ?, notes = ?
       WHERE id = ? AND animalId = ?`,
      [
        vaccineName,
        dateAdministered ? new Date(dateAdministered) : new Date(),
        nextDueDate ? new Date(nextDueDate) : null,
        administeredBy || 'Veterinarian',
        batchNumber || '',
        notes || '',
        req.params.recordId,
        req.params.id,
      ]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Vaccination record not found' });
    }

    const [updated] = await pool.query('SELECT * FROM animals WHERE id = ?', [req.params.id]);
    const [enriched] = await attachSubRecords(pool, updated);
    res.status(200).json({ success: true, data: enriched });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete vaccination record
// @route   DELETE /api/animals/:id/vaccinations/:recordId
// @access  Private
exports.deleteVaccination = async (req, res, next) => {
  try {
    const pool = getPool();
    const [rows] = await pool.query(
      'SELECT * FROM animals WHERE id = ? AND ownerId = ?',
      [req.params.id, req.user.id]
    );
    if (!rows.length) {
      return res.status(404).json({ success: false, message: 'Animal / Batch not found' });
    }

    const [result] = await pool.query(
      'DELETE FROM vaccinations WHERE id = ? AND animalId = ?',
      [req.params.recordId, req.params.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Vaccination record not found' });
    }

    const [updated] = await pool.query('SELECT * FROM animals WHERE id = ?', [req.params.id]);
    const [enriched] = await attachSubRecords(pool, updated);
    res.status(200).json({ success: true, data: enriched });
  } catch (error) {
    next(error);
  }
};

// @desc    Update daily milk record
// @route   PUT /api/animals/:id/milk/:recordId
// @access  Private
exports.updateMilkRecord = async (req, res, next) => {
  try {
    const pool = getPool();
    const [rows] = await pool.query(
      'SELECT * FROM animals WHERE id = ? AND ownerId = ?',
      [req.params.id, req.user.id]
    );
    if (!rows.length) {
      return res.status(404).json({ success: false, message: 'Animal not found' });
    }

    const { date, morningYield, eveningYield, fatPercentage, notes } = req.body;
    const morning = Number(morningYield) || 0;
    const evening = Number(eveningYield) || 0;
    const totalYield = Number((morning + evening).toFixed(2));

    const [result] = await pool.query(
      `UPDATE milk_records
       SET date = ?, morningYield = ?, eveningYield = ?, totalYield = ?, fatPercentage = ?, notes = ?
       WHERE id = ? AND animalId = ?`,
      [
        date ? new Date(date) : new Date(),
        morning,
        evening,
        totalYield,
        Number(fatPercentage) || 4.0,
        notes || '',
        req.params.recordId,
        req.params.id,
      ]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Milk record not found' });
    }

    const [updated] = await pool.query('SELECT * FROM animals WHERE id = ?', [req.params.id]);
    const [enriched] = await attachSubRecords(pool, updated);
    res.status(200).json({ success: true, data: enriched });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete daily milk record
// @route   DELETE /api/animals/:id/milk/:recordId
// @access  Private
exports.deleteMilkRecord = async (req, res, next) => {
  try {
    const pool = getPool();
    const [rows] = await pool.query(
      'SELECT * FROM animals WHERE id = ? AND ownerId = ?',
      [req.params.id, req.user.id]
    );
    if (!rows.length) {
      return res.status(404).json({ success: false, message: 'Animal not found' });
    }

    const [result] = await pool.query(
      'DELETE FROM milk_records WHERE id = ? AND animalId = ?',
      [req.params.recordId, req.params.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Milk record not found' });
    }

    const [updated] = await pool.query('SELECT * FROM animals WHERE id = ?', [req.params.id]);
    const [enriched] = await attachSubRecords(pool, updated);
    res.status(200).json({ success: true, data: enriched });
  } catch (error) {
    next(error);
  }
};

// @desc    Update daily poultry egg & mortality record
// @route   PUT /api/animals/:id/eggs/:recordId
// @access  Private
exports.updateEggRecord = async (req, res, next) => {
  try {
    const pool = getPool();
    const [rows] = await pool.query(
      'SELECT * FROM animals WHERE id = ? AND ownerId = ?',
      [req.params.id, req.user.id]
    );
    if (!rows.length) {
      return res.status(404).json({ success: false, message: 'Poultry batch not found' });
    }

    const [existingRec] = await pool.query(
      'SELECT * FROM egg_records WHERE id = ? AND animalId = ?',
      [req.params.recordId, req.params.id]
    );
    if (!existingRec.length) {
      return res.status(404).json({ success: false, message: 'Flock record not found' });
    }

    const oldMort = Number(existingRec[0].mortalityToday) || 0;
    const { date, eggsCollected, damagedEggs, mortalityToday, feedConsumedKg, notes } = req.body;
    const eggs = Math.max(0, Number(eggsCollected) || 0);
    const damaged = Math.max(0, Number(damagedEggs) || 0);
    const newMort = Math.max(0, Number(mortalityToday) || 0);
    const feedKg = Math.max(0, Number(feedConsumedKg) || 0);

    await pool.query(
      `UPDATE egg_records
       SET date = ?, eggsCollected = ?, damagedEggs = ?, mortalityToday = ?, feedConsumedKg = ?, notes = ?
       WHERE id = ? AND animalId = ?`,
      [
        date ? new Date(date) : new Date(),
        eggs,
        damaged,
        newMort,
        feedKg,
        notes || '',
        req.params.recordId,
        req.params.id,
      ]
    );

    const mortDiff = newMort - oldMort;
    if (mortDiff !== 0) {
      await pool.query(
        'UPDATE animals SET mortalityCount = GREATEST(0, mortalityCount + ?) WHERE id = ?',
        [mortDiff, req.params.id]
      );
    }

    const [updated] = await pool.query('SELECT * FROM animals WHERE id = ?', [req.params.id]);
    const [enriched] = await attachSubRecords(pool, updated);
    res.status(200).json({ success: true, data: enriched });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete daily poultry egg & mortality record
// @route   DELETE /api/animals/:id/eggs/:recordId
// @access  Private
exports.deleteEggRecord = async (req, res, next) => {
  try {
    const pool = getPool();
    const [rows] = await pool.query(
      'SELECT * FROM animals WHERE id = ? AND ownerId = ?',
      [req.params.id, req.user.id]
    );
    if (!rows.length) {
      return res.status(404).json({ success: false, message: 'Poultry batch not found' });
    }

    const [existingRec] = await pool.query(
      'SELECT * FROM egg_records WHERE id = ? AND animalId = ?',
      [req.params.recordId, req.params.id]
    );
    if (!existingRec.length) {
      return res.status(404).json({ success: false, message: 'Flock record not found' });
    }

    const oldMort = Number(existingRec[0].mortalityToday) || 0;
    await pool.query('DELETE FROM egg_records WHERE id = ? AND animalId = ?', [
      req.params.recordId,
      req.params.id,
    ]);

    if (oldMort > 0) {
      await pool.query(
        'UPDATE animals SET mortalityCount = GREATEST(0, mortalityCount - ?) WHERE id = ?',
        [oldMort, req.params.id]
      );
    }

    const [updated] = await pool.query('SELECT * FROM animals WHERE id = ?', [req.params.id]);
    const [enriched] = await attachSubRecords(pool, updated);
    res.status(200).json({ success: true, data: enriched });
  } catch (error) {
    next(error);
  }
};
