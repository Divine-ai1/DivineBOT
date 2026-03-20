// ============================================================
//  utils/giveawayManager.js
//  Handles giveaway scheduling, entries, and picking winners
// ============================================================

const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { Giveaway } = require('../models/index');
const { success, error, Colors } = require('./embeds');
const logger = require('./logger');

class GiveawayManager {
  constructor(client) {
    this.client = client;
    this.interval = null;
  }

  startScheduler() {
    // Check every 10 seconds for ended giveaways
    this.interval = setInterval(() => this.checkGiveaways(), 10000);
    logger.info('✅ Giveaway scheduler started');
  }

  async checkGiveaways() {
    try {
      const ended = await Giveaway.find({ ended: false, endsAt: { $lte: new Date() } });
      for (const g of ended) {
        const guild = this.client.guilds.cache.get(g.guildId);
        if (guild) await this.endGiveaway(g._id.toString(), guild);
      }
    } catch (err) {
      logger.error('Giveaway scheduler error:', err);
    }
  }

  async endGiveaway(giveawayId, guild) {
    try {
      const giveaway = await Giveaway.findById(giveawayId);
      if (!giveaway || giveaway.ended) return;

      await Giveaway.findByIdAndUpdate(giveawayId, { ended: true });

      const channel = guild.channels.cache.get(giveaway.channelId);
      if (!channel) return;

      // Pick winners
      const entries = [...giveaway.entries];
      const winners = [];
      const pool = [...entries];

      for (let i = 0; i < giveaway.winnerCount && pool.length > 0; i++) {
        const idx = Math.floor(Math.random() * pool.length);
        winners.push(pool.splice(idx, 1)[0]);
      }

      await Giveaway.findByIdAndUpdate(giveawayId, { winners });

      // Update original message
      try {
        const msg = await channel.messages.fetch(giveaway.messageId);
        const endedEmbed = new EmbedBuilder()
          .setColor(Colors.NEUTRAL)
          .setTitle('🎉 GIVEAWAY ENDED 🎉')
          .setDescription(`**Prize:** ${giveaway.prize}\n**Entries:** ${giveaway.entries.length}`)
          .addFields(
            { name: '🏆 Winners', value: winners.length ? winners.map(id => `<@${id}>`).join(', ') : 'No valid entries', inline: false },
            { name: '👤 Hosted by', value: `<@${giveaway.hostId}>`, inline: true },
            { name: '⏰ Ended', value: `<t:${Math.floor(Date.now() / 1000)}:R>`, inline: true },
          )
          .setTimestamp();

        const row = new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId(`giveaway_enter:${giveawayId}`)
            .setLabel(`Ended (${giveaway.entries.length})`)
            .setEmoji('🎉')
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(true),
        );

        await msg.edit({ embeds: [endedEmbed], components: [row] });
      } catch (_) {}

      // Announce winners
      if (winners.length) {
        await channel.send({
          content: winners.map(id => `<@${id}>`).join(' '),
          embeds: [new EmbedBuilder()
            .setColor(Colors.GIVEAWAY)
            .setTitle('🎉 Giveaway Results!')
            .setDescription(`Congratulations to ${winners.map(id => `<@${id}>`).join(', ')} for winning **${giveaway.prize}**!`)
            .addFields({ name: '🎁 Prize', value: giveaway.prize, inline: true })],
        });
      } else {
        await channel.send({ embeds: [new EmbedBuilder().setColor(Colors.ERROR).setTitle('😔 No Winners').setDescription(`No one entered the giveaway for **${giveaway.prize}**.`)] });
      }

    } catch (err) {
      logger.error(`Error ending giveaway ${giveawayId}:`, err);
    }
  }

  async enterGiveaway(interaction, giveawayId) {
    await interaction.deferReply({ ephemeral: true });

    try {
      const giveaway = await Giveaway.findById(giveawayId);
      if (!giveaway) return interaction.editReply({ embeds: [error('Not Found', 'Giveaway not found.')] });
      if (giveaway.ended) return interaction.editReply({ embeds: [error('Ended', 'This giveaway has already ended.')] });

      const userId = interaction.user.id;

      // Check if already entered
      if (giveaway.entries.includes(userId)) {
        // Toggle — leave the giveaway
        await Giveaway.findByIdAndUpdate(giveawayId, { $pull: { entries: userId } });
        await this.updateButtonCount(interaction.message, giveawayId, giveaway.entries.length - 1);
        return interaction.editReply({ embeds: [new EmbedBuilder().setColor(Colors.WARNING).setTitle('Left Giveaway').setDescription('You have left the giveaway.')] });
      }

      // Check requirements
      if (giveaway.requirements?.role) {
        const member = interaction.member;
        if (!member.roles.cache.has(giveaway.requirements.role)) {
          return interaction.editReply({ embeds: [error('Missing Role', `You need the <@&${giveaway.requirements.role}> role to enter.`)] });
        }
      }

      await Giveaway.findByIdAndUpdate(giveawayId, { $addToSet: { entries: userId } });
      const newCount = giveaway.entries.length + 1;
      await this.updateButtonCount(interaction.message, giveawayId, newCount);

      return interaction.editReply({ embeds: [new EmbedBuilder().setColor(Colors.SUCCESS).setTitle('🎉 Entered!').setDescription(`You have entered the giveaway for **${giveaway.prize}**!\n\nTotal entries: **${newCount}**`)] });
    } catch (err) {
      logger.error('Giveaway entry error:', err);
      interaction.editReply({ embeds: [error('Error', 'Failed to enter the giveaway.')] });
    }
  }

  async updateButtonCount(message, giveawayId, count) {
    try {
      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`giveaway_enter:${giveawayId}`)
          .setLabel(`Enter (${count})`)
          .setEmoji('🎉')
          .setStyle(ButtonStyle.Success),
      );
      await message.edit({ components: [row] });
    } catch (_) {}
  }
}

module.exports = GiveawayManager;
