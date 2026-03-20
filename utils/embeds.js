const { EmbedBuilder } = require('discord.js');

const Colors = {
  PRIMARY:  0x5865F2,  // Discord Blurple
  SUCCESS:  0x57F287,  // Green
  WARNING:  0xFEE75C,  // Yellow
  ERROR:    0xED4245,  // Red
  INFO:     0x5865F2,  // Blurple
  MODLOG:   0xEB459E,  // Pink
  TICKET:   0x00B0F4,  // Cyan
  MUSIC:    0xFF73FA,  // Purple
  GIVEAWAY: 0xF1C40F,  // Gold
  NEUTRAL:  0x99AAB5,  // Grey
};

/**
 * Base embed factory
 */
const base = (color = Colors.PRIMARY) =>
  new EmbedBuilder()
    .setColor(color)
    .setTimestamp()
    .setFooter({ text: 'UltimateBot' });

const success = (title, description) =>
  base(Colors.SUCCESS).setTitle(`✅ ${title}`).setDescription(description);

const error = (title, description) =>
  base(Colors.ERROR).setTitle(`❌ ${title}`).setDescription(description);

const warning = (title, description) =>
  base(Colors.WARNING).setTitle(`⚠️ ${title}`).setDescription(description);

const info = (title, description) =>
  base(Colors.INFO).setTitle(`ℹ️ ${title}`).setDescription(description);

const modlog = (action, moderator, target, reason, extra = {}) =>
  base(Colors.MODLOG)
    .setTitle(`🔨 ${action}`)
    .addFields(
      { name: 'User', value: `${target} (${target.id})`, inline: true },
      { name: 'Moderator', value: `${moderator}`, inline: true },
      { name: 'Reason', value: reason || 'No reason provided', inline: false },
      ...Object.entries(extra).map(([name, value]) => ({ name, value: String(value), inline: true }))
    );

const music = (title, description, thumbnail) => {
  const e = base(Colors.MUSIC).setTitle(`🎵 ${title}`).setDescription(description);
  if (thumbnail) e.setThumbnail(thumbnail);
  return e;
};

const giveaway = (prize, host, endsAt, winners) =>
  base(Colors.GIVEAWAY)
    .setTitle('🎉 GIVEAWAY 🎉')
    .setDescription(`**Prize:** ${prize}\n\nReact with 🎉 to enter!`)
    .addFields(
      { name: '🏆 Winners', value: String(winners), inline: true },
      { name: '⏰ Ends', value: `<t:${Math.floor(endsAt / 1000)}:R>`, inline: true },
      { name: '👤 Hosted by', value: `<@${host}>`, inline: true }
    );

module.exports = { Colors, base, success, error, warning, info, modlog, music, giveaway };
