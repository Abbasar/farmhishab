const dotenv = require('dotenv');
dotenv.config();

const app = require('../app');

// Export Express app for Vercel serverless function invocation
module.exports = app;
