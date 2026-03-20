// ============================================================
//  events/automod.js
//  Anti-spam and anti-link auto-moderation
// ============================================================

const GuildConfig = require('../models/GuildConfig');
const { warning } = require('../utils/embeds');
const logger = require('../utils/logger');

// Track message counts per user
const spamMap = new Map(); // userId:guildId -> [timestamps]

const SPAM_THRESHOLD = 5;   // messages
const SPAM_INTERVAL  = 3000; // ms

const URL_REGEX = /https?:\/\/[^\s]+|discord\.gg\/[^\s]+|discord\.com\/invite\/[^\s]+/gi;

module.exports = {
  name: 'messageCreate',
  async execute(message, client) {
    if (!message.guild || message.author.bot) return;
    if (message.member?.permissions.has('ManageMessages')) return; // Mods immune

    try {
      const config = await GuildConfig.findOne({ guildId: message.guild.id });
      if (!config) return;

      // ── Anti-Link ────────────────────────────────────────
      if (config.antiLink && URL_REGEX.test(message.content)) {
        await message.delete().catch(() => {});
        const warn = await message.channel.send({
          content: `${message.author}`,
          embeds: [warning('Anti-Link', 'Links are not allowed in this server!')],
        });
        setTimeout(() => warn.delete().catch(() => {}), 5000);
        return;
      }

      // ── Anti-Spam ────────────────────────────────────────
      if (config.antiSpam) {
        const key = `${message.author.id}:${message.guild.id}`;
        const now = Date.now();

        if (!spamMap.has(key)) spamMap.set(key, []);
        const timestamps = spamMap.get(key).filter(t => now - t < SPAM_INTERVAL);
        timestamps.push(now);
        spamMap.set(key, timestamps);

        if (timestamps.length >= SPAM_THRESHOLD) {
          spamMap.delete(key);
          // Delete recent messages
          const messages = await message.channel.messages.fetch({ limit: 10 });
          const userMessages = messages.filter(m => m.author.id === message.author.id);
          await message.channel.bulkDelete(userMessages, true).catch(() => {});

          // Timeout 30 seconds
          await message.member.timeout(30 * 1000, 'Anti-spam: excessive messages').catch(() => {});

          const warn = await message.channel.send({
            content: `${message.author}`,
            embeds: [warning('Anti-Spam', 'You have been timed out for spamming!')],
          });
          setTimeout(() => warn.delete().catch(() => {}), 8000);
        }
      }

      // ── Bad Words Filter ─────────────────────────────────
      if (config.antiBadWords && config.badWords?.length) {
        const lower = message.content.toLowerCase();
        const found = config.badWords.some(w => lower.includes(w.toLowerCase()));
        if (found) {
          await message.delete().catch(() => {});
          const warn = await message.channel.send({
            content: `${message.author}`,
            embeds: [warning('Word Filter', 'Your message contained a prohibited word.')],
          });
          setTimeout(() => warn.delete().catch(() => {}), 5000);
        }
      }

      // ── AFK Detection ────────────────────────────────────
      if (message.mentions.users.size) {
        const { User } = require('../models/index');
        for (const [, mentionedUser] of message.mentions.users) {
          const userData = await User.findOne({ userId: mentionedUser.id, guildId: message.guild.id });
          if (userData?.afk) {
            message.reply({
              embeds: [warning(`${mentionedUser.username} is AFK`, userData.afk)],
            }).catch(() => {});
          }
        }
      }

      // ── AFK Return ───────────────────────────────────────
      const { User } = require('../models/index');
      const userData = await User.findOne({ userId: message.author.id, guildId: message.guild.id });
      if (userData?.afk) {
        await User.findOneAndUpdate({ userId: message.author.id, guildId: message.guild.id }, { $unset: { afk: 1 } });
        const ret = await message.channel.send({
          embeds: [{ color: 0x57F287, description: `✅ Welcome back ${message.author}! Your AFK status has been removed.` }],
        });
        setTimeout(() => ret.delete().catch(() => {}), 5000);
      }

    } catch (err) {
      logger.error('Automod error:', err);
    }
  }
};
