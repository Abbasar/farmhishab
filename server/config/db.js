const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

let pool = null;
let schemaInitialized = false;

function loadDbConfig() {
  const jsonPath = path.join(__dirname, 'db.json');
  if (fs.existsSync(jsonPath)) {
    const raw = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
    return {
      host: raw.host || 'localhost',
      port: Number(raw.port) || 3306,
      database: raw.database,
      user: raw.user,
      password: raw.password,
      jwtSecret: raw.jwtSecret || process.env.JWT_SECRET,
    };
  }

  return {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    database: process.env.DB_NAME || 'farmhishab',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    jwtSecret: process.env.JWT_SECRET,
  };
}

function getJwtSecret() {
  const cfg = loadDbConfig();
  return cfg.jwtSecret || process.env.JWT_SECRET || 'farmhishab_jwt_secret_dev_key_2026_secure';
}

function getPool() {
  if (!pool) {
    const cfg = loadDbConfig();
    pool = mysql.createPool({
      host: cfg.host,
      port: cfg.port,
      database: cfg.database,
      user: cfg.user,
      password: cfg.password,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      decimalNumbers: true,
    });
  }
  return pool;
}

async function ensureColumn(p, table, column, definition) {
  try {
    const [cols] = await p.query(
      `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
      [table, column]
    );
    if (cols.length === 0) {
      await p.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`);
    }
  } catch (e) {
    if (e.code !== 'ER_DUP_FIELDNAME') throw e;
  }
}

async function initSchema() {
  if (schemaInitialized) return;
  const p = getPool();

  await p.query(`
    CREATE TABLE IF NOT EXISTS users (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(150) NOT NULL,
      farmName VARCHAR(200) NOT NULL,
      email VARCHAR(190) NOT NULL UNIQUE,
      password VARCHAR(255) NOT NULL,
      phone VARCHAR(50) DEFAULT '',
      address VARCHAR(255) DEFAULT '',
      role ENUM('farmer', 'admin') DEFAULT 'farmer',
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await ensureColumn(p, 'users', 'role', "ENUM('farmer', 'admin') DEFAULT 'farmer'");
  await ensureColumn(p, 'users', 'parentOwnerId', 'INT NULL');
  await ensureColumn(p, 'users', 'staffRole', "VARCHAR(40) DEFAULT 'owner'");
  await ensureColumn(p, 'users', 'resetOtp', 'VARCHAR(16) NULL');
  await ensureColumn(p, 'users', 'resetOtpExpires', 'DATETIME NULL');

  // Ensure admin@gmail.com exists with role='admin' and all other accounts (e.g. Mohammad Rahman) are 'farmer'
  try {
    const [adminRows] = await p.query("SELECT id FROM users WHERE email = 'admin@gmail.com'");
    if (adminRows.length === 0) {
      const salt = await bcrypt.genSalt(10);
      const hashed = await bcrypt.hash('123456', salt);
      await p.query(
        `INSERT INTO users (name, farmName, email, password, phone, address, role)
         VALUES ('Platform Admin', 'FarmHishab HQ', 'admin@gmail.com', ?, '', '', 'admin')`,
        [hashed]
      );
    } else {
      await p.query("UPDATE users SET role = 'admin' WHERE email = 'admin@gmail.com'");
    }
    await p.query("UPDATE users SET role = 'farmer' WHERE email != 'admin@gmail.com' AND role = 'admin'");
    await p.query("DELETE f FROM farms f INNER JOIN users u ON f.ownerId = u.id WHERE u.email = 'admin@gmail.com'");
    await p.query("DELETE c FROM cashboxes c INNER JOIN users u ON c.ownerId = u.id WHERE u.email = 'admin@gmail.com'");
  } catch (e) {
    console.warn('Admin seed note:', e.message);
  }

  await p.query(`
    CREATE TABLE IF NOT EXISTS animals (
      id INT AUTO_INCREMENT PRIMARY KEY,
      ownerId INT NOT NULL,
      tagId VARCHAR(80) NOT NULL,
      name VARCHAR(150) DEFAULT '',
      species ENUM('cow', 'buffalo', 'goat', 'sheep', 'poultry', 'other') DEFAULT 'cow',
      trackingMode ENUM('individual', 'batch') DEFAULT 'individual',
      quantity INT NOT NULL DEFAULT 1,
      mortalityCount INT NOT NULL DEFAULT 0,
      breed VARCHAR(150) DEFAULT 'Crossbreed',
      gender VARCHAR(20) DEFAULT 'female',
      ageMonths INT NOT NULL DEFAULT 0,
      ageUnit ENUM('months', 'days', 'weeks') DEFAULT 'months',
      weight DECIMAL(10,2) NOT NULL DEFAULT 0,
      healthStatus ENUM('healthy', 'sick', 'under_treatment', 'quarantined', 'pregnant', 'lactating') DEFAULT 'healthy',
      stage VARCHAR(50) DEFAULT 'milking',
      notes TEXT,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY unique_owner_tag (ownerId, tagId),
      FOREIGN KEY (ownerId) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  // Safe migrations for existing animals table
  await ensureColumn(p, 'animals', 'trackingMode', "ENUM('individual', 'batch') DEFAULT 'individual'");
  await ensureColumn(p, 'animals', 'quantity', 'INT NOT NULL DEFAULT 1');
  await ensureColumn(p, 'animals', 'mortalityCount', 'INT NOT NULL DEFAULT 0');
  await ensureColumn(p, 'animals', 'ageUnit', "ENUM('months', 'days', 'weeks') DEFAULT 'months'");
  await ensureColumn(p, 'animals', 'ageStartDate', 'DATETIME NULL');

  try {
    await p.query(`ALTER TABLE animals MODIFY COLUMN gender VARCHAR(20) DEFAULT 'female'`);
    await p.query(`ALTER TABLE animals MODIFY COLUMN stage VARCHAR(50) DEFAULT 'milking'`);
  } catch (e) {
    console.warn('Migration note:', e.message);
  }

  await p.query(`
    CREATE TABLE IF NOT EXISTS vaccinations (
      id INT AUTO_INCREMENT PRIMARY KEY,
      animalId INT NOT NULL,
      vaccineName VARCHAR(200) NOT NULL,
      dateAdministered DATETIME DEFAULT CURRENT_TIMESTAMP,
      nextDueDate DATETIME NULL,
      administeredBy VARCHAR(150) DEFAULT 'Veterinarian',
      batchNumber VARCHAR(100) DEFAULT '',
      notes TEXT,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (animalId) REFERENCES animals(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await p.query(`
    CREATE TABLE IF NOT EXISTS milk_records (
      id INT AUTO_INCREMENT PRIMARY KEY,
      animalId INT NOT NULL,
      date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      morningYield DECIMAL(10,2) DEFAULT 0,
      eveningYield DECIMAL(10,2) DEFAULT 0,
      totalYield DECIMAL(10,2) NOT NULL DEFAULT 0,
      fatPercentage DECIMAL(5,2) DEFAULT 4.0,
      notes TEXT,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (animalId) REFERENCES animals(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await p.query(`
    CREATE TABLE IF NOT EXISTS egg_records (
      id INT AUTO_INCREMENT PRIMARY KEY,
      animalId INT NOT NULL,
      date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      eggsCollected INT DEFAULT 0,
      damagedEggs INT DEFAULT 0,
      mortalityToday INT DEFAULT 0,
      feedConsumedKg DECIMAL(10,2) DEFAULT 0,
      notes TEXT,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (animalId) REFERENCES animals(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await p.query(`
    CREATE TABLE IF NOT EXISTS inventories (
      id INT AUTO_INCREMENT PRIMARY KEY,
      ownerId INT NOT NULL,
      name VARCHAR(180) NOT NULL,
      category VARCHAR(80) NOT NULL DEFAULT 'Energy Grain',
      stockQuantity DECIMAL(10,2) NOT NULL DEFAULT 0,
      unit VARCHAR(30) DEFAULT 'kg',
      costPerKg DECIMAL(10,2) NOT NULL DEFAULT 0,
      minThreshold DECIMAL(10,2) DEFAULT 50,
      dryMatter DECIMAL(6,2) DEFAULT 90,
      crudeProtein DECIMAL(6,2) NOT NULL DEFAULT 10,
      metabolizableEnergy DECIMAL(6,2) NOT NULL DEFAULT 10,
      crudeFiber DECIMAL(6,2) DEFAULT 10,
      calcium DECIMAL(6,2) DEFAULT 0.5,
      phosphorus DECIMAL(6,2) DEFAULT 0.3,
      supplier VARCHAR(200) DEFAULT '',
      notes TEXT,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY unique_owner_feed (ownerId, name),
      FOREIGN KEY (ownerId) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await p.query(`
    CREATE TABLE IF NOT EXISTS ration_plans (
      id INT AUTO_INCREMENT PRIMARY KEY,
      ownerId INT NOT NULL,
      name VARCHAR(200) NOT NULL,
      animalId INT NULL,
      animalGroup VARCHAR(150) DEFAULT 'Lactating Cows',
      species VARCHAR(40) DEFAULT 'cow',
      targetWeight DECIMAL(10,2) NOT NULL DEFAULT 450,
      dailyMilkYield DECIMAL(10,2) DEFAULT 0,
      milkFatPercentage DECIMAL(5,2) DEFAULT 4.0,
      selectedIngredients JSON NOT NULL,
      totalCost DECIMAL(10,2) NOT NULL DEFAULT 0,
      calculatedNutrition JSON NOT NULL,
      notes TEXT,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (ownerId) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (animalId) REFERENCES animals(id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await p.query(`
    CREATE TABLE IF NOT EXISTS transactions (
      id INT AUTO_INCREMENT PRIMARY KEY,
      ownerId INT NOT NULL,
      type ENUM('income', 'expense') NOT NULL,
      category VARCHAR(80) NOT NULL,
      amount DECIMAL(12,2) NOT NULL,
      date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      paymentMethod VARCHAR(50) DEFAULT 'cash',
      relatedAnimalId INT NULL,
      reference VARCHAR(120) DEFAULT '',
      notes TEXT,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_owner_date (ownerId, date),
      FOREIGN KEY (ownerId) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (relatedAnimalId) REFERENCES animals(id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await ensureColumn(p, 'transactions', 'cashboxId', 'INT NULL');

  await p.query(`
    CREATE TABLE IF NOT EXISTS cashboxes (
      id INT AUTO_INCREMENT PRIMARY KEY,
      ownerId INT NOT NULL,
      name VARCHAR(120) NOT NULL,
      type ENUM('cash', 'mobile_banking', 'bank', 'other') DEFAULT 'cash',
      accountNumber VARCHAR(100) DEFAULT '',
      balance DECIMAL(14,2) NOT NULL DEFAULT 0,
      isDefault TINYINT(1) NOT NULL DEFAULT 0,
      notes TEXT,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (ownerId) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await p.query(`
    CREATE TABLE IF NOT EXISTS farms (
      id INT AUTO_INCREMENT PRIMARY KEY,
      ownerId INT NOT NULL,
      name VARCHAR(180) NOT NULL,
      farmType ENUM('cow', 'buffalo', 'goat', 'sheep', 'poultry', 'mixed') NOT NULL DEFAULT 'cow',
      packagePlan VARCHAR(80) NOT NULL DEFAULT 'dairy_pro',
      packageStatus ENUM('active', 'trial', 'expired') DEFAULT 'active',
      monthlyFee DECIMAL(10,2) NOT NULL DEFAULT 499,
      location VARCHAR(200) DEFAULT '',
      isActive TINYINT(1) NOT NULL DEFAULT 1,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (ownerId) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await p.query(`
    CREATE TABLE IF NOT EXISTS package_orders (
      id INT AUTO_INCREMENT PRIMARY KEY,
      userId INT NULL,
      buyerName VARCHAR(150) NOT NULL,
      buyerEmail VARCHAR(190) NOT NULL,
      buyerPhone VARCHAR(50) DEFAULT '',
      farmName VARCHAR(180) NOT NULL,
      farmType ENUM('cow', 'buffalo', 'goat', 'sheep', 'poultry', 'mixed') DEFAULT 'cow',
      packagePlan VARCHAR(80) NOT NULL,
      monthlyFee DECIMAL(10,2) NOT NULL DEFAULT 499,
      paymentMethod VARCHAR(50) DEFAULT 'bkash',
      transactionId VARCHAR(120) DEFAULT '',
      status ENUM('pending', 'approved', 'rejected') DEFAULT 'pending',
      notes TEXT,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (userId) REFERENCES users(id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  // Multi-farm isolation & subscription expiry columns
  await ensureColumn(p, 'farms', 'expiresAt', 'DATETIME NULL');
  await ensureColumn(p, 'animals', 'farmId', 'INT NULL');
  await ensureColumn(p, 'inventories', 'farmId', 'INT NULL');
  await ensureColumn(p, 'ration_plans', 'farmId', 'INT NULL');
  await ensureColumn(p, 'transactions', 'farmId', 'INT NULL');
  await ensureColumn(p, 'cashboxes', 'farmId', 'INT NULL');
  await ensureColumn(p, 'package_orders', 'farmId', 'INT NULL');
  await ensureColumn(p, 'package_orders', 'orderType', "VARCHAR(30) DEFAULT 'purchase'");
  await ensureColumn(p, 'package_orders', 'senderPhone', "VARCHAR(50) DEFAULT ''");

  try {
    await p.query(
      "ALTER TABLE farms MODIFY COLUMN packageStatus ENUM('active', 'trial', 'pending', 'expired') DEFAULT 'active'"
    );
  } catch (e) {
    // ignore if already altered
  }

  await p.query(`
    CREATE TABLE IF NOT EXISTS packages (
      id INT AUTO_INCREMENT PRIMARY KEY,
      slug VARCHAR(80) NOT NULL UNIQUE,
      name VARCHAR(180) NOT NULL,
      farmType ENUM('cow', 'buffalo', 'goat', 'sheep', 'poultry', 'mixed') NOT NULL DEFAULT 'cow',
      monthlyFee DECIMAL(10,2) NOT NULL DEFAULT 499,
      isFree TINYINT(1) NOT NULL DEFAULT 0,
      trialDays INT NOT NULL DEFAULT 7,
      durationDays INT NOT NULL DEFAULT 30,
      badge VARCHAR(80) DEFAULT '',
      description TEXT,
      features JSON,
      isActive TINYINT(1) NOT NULL DEFAULT 1,
      sortOrder INT NOT NULL DEFAULT 0,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  const [pkgCount] = await p.query('SELECT COUNT(*) AS cnt FROM packages');
  if (Number(pkgCount[0]?.cnt || 0) === 0) {
    const defaultPackages = [
      [
        'dairy_pro',
        'Dairy & Cattle Package',
        'cow',
        499,
        0,
        7,
        30,
        'MOST POPULAR',
        'Complete dairy cow, bull fattening & calf management.',
        JSON.stringify([
          'Auto-incrementing Daily Age',
          'Morning & Evening Milk + Fat% Logs',
          'NRC Dairy Ration Formulation (kcal)',
          'Vaccination & Booster Alerts',
          'Default Cashbox + bKash/Nagad Sync',
        ]),
        1,
        1,
      ],
      [
        'poultry_pro',
        'Poultry Flock Package',
        'poultry',
        499,
        0,
        7,
        30,
        'BROILER & LAYER',
        'Batch-wise Broiler, Layer & Sonali poultry management.',
        JSON.stringify([
          'Batch Bird Count & Mortality Tracking',
          'Daily Egg & Feed (FCR) Logs',
          'Least-Cost LP Ration Optimizer (100 kg)',
          'BLRI Bangladesh Feed Composition Sync',
          'Default Cashbox + Expense Ledger',
        ]),
        1,
        2,
      ],
      [
        'goat_pro',
        'Goat Farm Package',
        'goat',
        399,
        0,
        7,
        30,
        'SMALL RUMINANT',
        'Black Bengal & crossbred goat herd management.',
        JSON.stringify([
          'Doe, Buck & Kid Growth Tracking',
          'Daily Auto-Age & Health Status',
          'PPR & FMD Vaccination Timeline',
          'Goat NRC Ration Planner',
          'Cashbox & Profit/Loss Ledger',
        ]),
        1,
        3,
      ],
      [
        'sheep_pro',
        'Sheep Farm Package',
        'sheep',
        399,
        0,
        7,
        30,
        'FLOCK & LAMB',
        'Commercial sheep breeding & fattening panel.',
        JSON.stringify([
          'Individual & Flock Tracking',
          'Auto-Age & Weight Gain Logs',
          'Vaccination & Deworming History',
          'Balanced Feed Formulation',
          'Cashbox & Financial Accounting',
        ]),
        1,
        4,
      ],
      [
        'buffalo_pro',
        'Buffalo Dairy Package',
        'buffalo',
        499,
        0,
        7,
        30,
        'HIGH-FAT DAIRY',
        'Specialized buffalo dairy & fattening operations.',
        JSON.stringify([
          'High-Fat Milk & Yield Records',
          'Daily Auto-Age & Health Tracking',
          'Buffalo NRC Ration Formulation',
          'Vaccination & Treatment History',
          'Multi-Wallet Cashbox Sync',
        ]),
        1,
        5,
      ],
      [
        'mixed_pro',
        'Multi-Species Bundle',
        'mixed',
        899,
        0,
        7,
        30,
        'ALL-IN-ONE',
        'Run multiple species under one unified farm package.',
        JSON.stringify([
          'All Animal Panels Included',
          'Separate Cattle & Poultry Rationing',
          'Multi-Cashbox Accounting',
          'Priority Support',
        ]),
        1,
        6,
      ],
    ];
    await p.query(
      `INSERT INTO packages (slug, name, farmType, monthlyFee, isFree, trialDays, durationDays, badge, description, features, isActive, sortOrder)
       VALUES ?`,
      [defaultPackages]
    );
  }

  await p.query(`
    CREATE TABLE IF NOT EXISTS business_settings (
      id INT PRIMARY KEY,
      config JSON NOT NULL,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  const [setRows] = await p.query('SELECT id FROM business_settings WHERE id = 1');
  if (!setRows.length) {
    const defaultSettings = {
      bkash: {
        enabled: true,
        number: '01700-000000',
        accountType: 'Personal (Send Money)',
        instructions: 'bKash Send Money করে আপনার Transaction ID (TrxID) নিচে দিন।',
      },
      nagad: {
        enabled: true,
        number: '01700-000000',
        accountType: 'Personal (Send Money)',
        instructions: 'Nagad Send Money করে আপনার Transaction ID (TrxID) নিচে দিন।',
      },
      rocket: {
        enabled: false,
        number: '',
        accountType: 'Personal',
        instructions: '',
      },
      bank: {
        enabled: false,
        bankName: '',
        accountName: '',
        accountNumber: '',
        branch: '',
        instructions: '',
      },
      defaultTrialDays: 7,
      allowTrial: true,
      requireTrxId: true,
      autoApproveFree: true,
      supportWhatsapp: '01700-000000',
      noticeBanner: '',
    };
    await p.query('INSERT INTO business_settings (id, config) VALUES (1, ?)', [
      JSON.stringify(defaultSettings),
    ]);
  }

  schemaInitialized = true;
}

async function connectDB() {
  const p = getPool();
  await p.query('SELECT 1');
  await initSchema();
  return p;
}

module.exports = {
  getPool,
  connectDB,
  initSchema,
  getJwtSecret,
};
