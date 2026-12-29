const dotenv = require('dotenv');
dotenv.config();

const { connectDB, getPool } = require('../config/db');

const resetData = async () => {
  await connectDB();
  const pool = getPool();

  console.log('Resetting all farm operational data in MySQL...');
  await pool.query('SET FOREIGN_KEY_CHECKS = 0');
  await pool.query('TRUNCATE TABLE transactions');
  await pool.query('TRUNCATE TABLE ration_plans');
  await pool.query('TRUNCATE TABLE milk_records');
  await pool.query('TRUNCATE TABLE vaccinations');
  await pool.query('TRUNCATE TABLE animals');
  await pool.query('TRUNCATE TABLE inventories');
  await pool.query('SET FOREIGN_KEY_CHECKS = 1');

  const [users] = await pool.query('SELECT COUNT(*) AS count FROM users');
  console.log(`✅ All farm data cleared! (Retained ${users[0].count} user account(s) for login)`);
  process.exit(0);
};

resetData().catch((err) => {
  console.error('Reset error:', err);
  process.exit(1);
});
