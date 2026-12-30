const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const { connectDB } = require('./config/db');
const errorHandler = require('./middleware/errorHandler');

// Route imports
const authRoutes = require('./routes/authRoutes');
const animalRoutes = require('./routes/animalRoutes');
const inventoryRoutes = require('./routes/inventoryRoutes');
const rationRoutes = require('./routes/rationRoutes');
const transactionRoutes = require('./routes/transactionRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const cashboxRoutes = require('./routes/cashboxRoutes');
const farmRoutes = require('./routes/farmRoutes');
const adminRoutes = require('./routes/adminRoutes');
const staffRoutes = require('./routes/staffRoutes');
const packageRoutes = require('./routes/packageRoutes');

const app = express();

// Middlewares
app.use(cors({
  origin: '*',
  credentials: true,
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Database connection & schema initialization middleware
app.use(async (req, res, next) => {
  if (req.path === '/api/health' || req.path === '/farmhishab/api/health') {
    return next();
  }
  if (!req.path.startsWith('/api') && !req.path.startsWith('/farmhishab/api')) {
    return next();
  }
  try {
    await connectDB();
    next();
  } catch (err) {
    return res.status(503).json({
      success: false,
      message: 'Database connection failed. Please verify MySQL configuration.',
      error: err.message,
    });
  }
});

// Unified API Router
const apiRouter = express.Router();
apiRouter.get('/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'FarmHishab API (MySQL)',
    timestamp: new Date().toISOString(),
  });
});
apiRouter.use('/auth', authRoutes);
apiRouter.use('/animals', animalRoutes);
apiRouter.use('/inventory', inventoryRoutes);
apiRouter.use('/rations', rationRoutes);
apiRouter.use('/transactions', transactionRoutes);
apiRouter.use('/dashboard', dashboardRoutes);
apiRouter.use('/cashboxes', cashboxRoutes);
apiRouter.use('/farms', farmRoutes);
apiRouter.use('/admin', adminRoutes);
apiRouter.use('/staff', staffRoutes);
apiRouter.use('/packages', packageRoutes);

// Mount API on both root /api and subpath /farmhishab/api (for cPanel Passenger)
app.use('/api', apiRouter);
app.use('/farmhishab/api', apiRouter);

// Serve built React frontend if present in ./public
const publicDir = path.join(__dirname, 'public');
if (fs.existsSync(publicDir)) {
  app.use('/farmhishab', express.static(publicDir));
  app.use('/', express.static(publicDir));

  app.get(['/farmhishab', '/farmhishab/*'], (req, res) => {
    res.sendFile(path.join(publicDir, 'index.html'));
  });
}

// 404 handler for unknown API routes
app.use('/api/*', (req, res) => {
  res.status(404).json({
    success: false,
    message: `Cannot ${req.method} ${req.originalUrl}`,
  });
});
app.use('/farmhishab/api/*', (req, res) => {
  res.status(404).json({
    success: false,
    message: `Cannot ${req.method} ${req.originalUrl}`,
  });
});

// Fallback for root SPA if public exists
if (fs.existsSync(publicDir)) {
  app.get('*', (req, res) => {
    res.sendFile(path.join(publicDir, 'index.html'));
  });
} else {
  app.use('*', (req, res) => {
    res.status(404).json({
      success: false,
      message: `Cannot ${req.method} ${req.originalUrl}`,
    });
  });
}

// Global Central Error Handler
app.use(errorHandler);

module.exports = app;
