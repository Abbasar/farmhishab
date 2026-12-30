const express = require('express');
const router = express.Router();
const {
  createPackageOrder,
  claimOwnerAdmin,
  getAdminOverview,
  updateOrderStatus,
  adminUpdateFarm,
  adminUpdateUser,
  adminDeleteUser,
  getAdminPackages,
  createPackage,
  updatePackage,
  deletePackage,
  getSettings,
  updateSettings,
} = require('../controllers/adminController');
const { protect } = require('../middleware/authMiddleware');

const requireAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Admin access required to manage platform business.',
    });
  }
  next();
};

// Public package purchase endpoint (for Home page)
router.post('/orders', createPackageOrder);

// Bootstrap owner admin if none exists
router.post('/claim-owner', protect, claimOwnerAdmin);

// Protected Admin Business Management endpoints
router.get('/overview', protect, requireAdmin, getAdminOverview);
router.put('/orders/:id', protect, requireAdmin, updateOrderStatus);
router.put('/farms/:id', protect, requireAdmin, adminUpdateFarm);
router.put('/users/:id', protect, requireAdmin, adminUpdateUser);
router.delete('/users/:id', protect, requireAdmin, adminDeleteUser);

// Package CRUD
router.get('/packages', protect, requireAdmin, getAdminPackages);
router.post('/packages', protect, requireAdmin, createPackage);
router.put('/packages/:id', protect, requireAdmin, updatePackage);
router.delete('/packages/:id', protect, requireAdmin, deletePackage);

// Business & Payment Settings
router.get('/settings', protect, requireAdmin, getSettings);
router.put('/settings', protect, requireAdmin, updateSettings);

module.exports = router;
