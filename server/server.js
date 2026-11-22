const dotenv = require('dotenv');
dotenv.config();

const app = require('./app');
const connectDB = require('./config/db');

const PORT = process.env.PORT || 5000;

// Connect to MongoDB and start HTTP listener
connectDB()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`🚀 FarmHishab Backend Server running in ${process.env.NODE_ENV || 'development'} mode on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Failed to connect to database at startup:', err.message);
    // Still start server to serve health check or informative errors
    app.listen(PORT, () => {
      console.log(`⚠️ FarmHishab Server started with database warning on http://localhost:${PORT}`);
    });
  });

module.exports = app;
