const dotenv = require('dotenv');
dotenv.config();

const app = require('./app');
const { connectDB } = require('./config/db');

const PORT = process.env.PORT || 5000;

connectDB()
  .then(() => {
    console.log('✅ MySQL database connected & schema ready.');
  })
  .catch((err) => {
    console.error('⚠️ Initial MySQL connection warning:', err.message);
  });

app.listen(PORT, () => {
  console.log(`🚀 FarmHishab Backend Server running on port ${PORT}`);
});

module.exports = app;
