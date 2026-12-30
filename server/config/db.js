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
