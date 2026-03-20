const mongoose = require('mongoose');

// ─── User Profile ─────────────────────────────────────────────
const UserSchema = new mongoose.Schema({
  userId:      { type: String, required: true },
  guildId:     { type: String, required: true },
  xp:          { type: Number, default: 0 },
  level:       { type: Number, default: 0 },
  messages:    { type: Number, default: 0 },
  warnings:    [{ reason: String, moderator: String, date: Date }],
  economy: {
    balance:   { type: Number, default: 0 },
    bank:      { type: Number, default: 0 },
    lastDaily: Date,
    lastWork:  Date,
  },
  reputation:  { type: Number, default: 0 },
  lastRep:     Date,
  afk:         String, // AFK message
}, { timestamps: true });
UserSchema.index({ userId: 1, guildId: 1 }, { unique: true });

// ─── Ticket ───────────────────────────────────────────────────
const TicketSchema = new mongoose.Schema({
  guildId:      { type: String, required: true },
  channelId:    { type: String, required: true, unique: true },
  userId:       { type: String, required: true },
  ticketNumber: { type: Number, required: true },
  category:     String,
  status:       { type: String, enum: ['open', 'closed', 'claimed'], default: 'open' },
  claimedBy:    String,
  participants: [String],
  reason:       String,
  closedAt:     Date,
  closedBy:     String,
}, { timestamps: true });

// ─── Giveaway ─────────────────────────────────────────────────
const GiveawaySchema = new mongoose.Schema({
  guildId:     { type: String, required: true },
  channelId:   { type: String, required: true },
  messageId:   { type: String, required: true, unique: true },
  prize:       { type: String, required: true },
  hostId:      { type: String, required: true },
  winnerCount: { type: Number, default: 1 },
  endsAt:      { type: Date, required: true },
  ended:       { type: Boolean, default: false },
  winners:     [String],
  entries:     [String],
  requirements: {
    minLevel: Number,
    role:     String,
  },
}, { timestamps: true });

// ─── Modlog Case ──────────────────────────────────────────────
const CaseSchema = new mongoose.Schema({
  guildId:     { type: String, required: true },
  caseNumber:  { type: Number, required: true },
  type:        { type: String, enum: ['warn', 'mute', 'kick', 'ban', 'unban', 'unmute', 'softban', 'note'] },
  userId:      String,
  moderatorId: String,
  reason:      String,
  duration:    Number, // ms
  expiresAt:   Date,
  active:      { type: Boolean, default: true },
}, { timestamps: true });

// ─── Mute/Temp-Ban Timers ─────────────────────────────────────
const TimerSchema = new mongoose.Schema({
  guildId:   String,
  userId:    String,
  type:      { type: String, enum: ['mute', 'ban'] },
  expiresAt: Date,
  roleId:    String, // saved mute role
});

module.exports = {
  User:     mongoose.model('User', UserSchema),
  Ticket:   mongoose.model('Ticket', TicketSchema),
  Giveaway: mongoose.model('Giveaway', GiveawaySchema),
  Case:     mongoose.model('Case', CaseSchema),
  Timer:    mongoose.model('Timer', TimerSchema),
};
