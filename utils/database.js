const mongoose = require('mongoose');
const logger = require('./logger');

const connectDatabase = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/discordbot', {
      serverSelectionTimeoutMS: 5000,
    });
    logger.info('✅ Connected to MongoDB');
  } catch (err) {
    logger.warn('⚠️  MongoDB connection failed. Running without database (some features disabled).');
    logger.warn(err.message);
  }
};

module.exports = { connectDatabase };
