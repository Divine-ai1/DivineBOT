// ============================================================
//  events/guildMemberAdd.js
//  Handles welcome messages and auto-roles on member join
// ============================================================

const { EmbedBuilder } = require('discord.js');
const GuildConfig = require('../models/GuildConfig');
const { Colors } = require('../utils/embeds');
const logger = require('../utils/logger');

module.exports = {
  name: 'guildMemberAdd',
  async execute(member, client) {
    try {
      const config = await GuildConfig.findOne({ guildId: member.guild.id });
      if (!config) return;

      // ── Auto Roles ──────────────────────────────────────
      if (config.autoRole?.length) {
        for (const roleId of config.autoRole) {
          const role = member.guild.roles.cache.get(roleId);
          if (role) await member.roles.add(role).catch(() => {});
        }
      }

      // ── Welcome Message ──────────────────────────────────
      if (config.welcomeChannel && config.joinMessage) {
        const channel = member.guild.channels.cache.get(config.welcomeChannel);
        if (!channel) return;

        const msg = config.joinMessage
          .replace('{user}', member.toString())
          .replace('{username}', member.user.username)
          .replace('{server}', member.guild.name)
          .replace('{count}', String(member.guild.memberCount))
          .replace('{tag}', member.user.tag);

        const embed = new EmbedBuilder()
          .setColor(Colors.SUCCESS)
          .setTitle(`👋 Welcome to ${member.guild.name}!`)
          .setDescription(msg)
          .setThumbnail(member.user.displayAvatarURL({ dynamic: true }))
          .addFields(
            { name: '📋 Account Created', value: `<t:${Math.floor(member.user.createdTimestamp / 1000)}:R>`, inline: true },
            { name: '👥 Member Count', value: String(member.guild.memberCount), inline: true },
          )
          .setTimestamp();

        await channel.send({ embeds: [embed] }).catch(() => {});
      }
    } catch (err) {
      logger.error('guildMemberAdd error:', err);
    }
  }
};
