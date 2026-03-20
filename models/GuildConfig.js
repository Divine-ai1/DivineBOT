const mongoose = require('mongoose');

const GuildConfigSchema = new mongoose.Schema({
  guildId: { type: String, required: true, unique: true },
  prefix: { type: String, default: '!' },
  modLogChannel: String,
  welcomeChannel: String,
  ticketCategory: String,
  ticketLogChannel: String,
  muteRole: String,
  autoRole: [String],
  disabledCommands: [String],
  levelUpChannel: String,
  language: { type: String, default: 'en' },
  antiSpam: { type: Boolean, default: false },
  antiLink: { type: Boolean, default: false },
  antiBadWords: { type: Boolean, default: false },
  badWords: [String],
  giveawayRole: String,
  djRole: String,
  suggestionChannel: String,
  reportChannel: String,
  verifyChannel: String,
  verifyRole: String,
  joinMessage: String,
  leaveMessage: String,
  boostMessage: String,
  updatedAt: { type: Date, default: Date.now },
}, { timestamps: true });

module.exports = mongoose.model('GuildConfig', GuildConfigSchema);
