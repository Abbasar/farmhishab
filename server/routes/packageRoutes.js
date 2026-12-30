const express = require('express');
const router = express.Router();
const { getPublicPackages } = require('../controllers/packageController');

router.get('/', getPublicPackages);

module.exports = router;
