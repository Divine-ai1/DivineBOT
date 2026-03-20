// ============================================================
//  utils/ticketManager.js
//  Handles all ticket system logic
// ============================================================

const {
  ChannelType, PermissionFlagsBits, EmbedBuilder,
  ActionRowBuilder, ButtonBuilder, ButtonStyle, AttachmentBuilder,
} = require('discord.js');
const { Ticket } = require('../models/index');
const GuildConfig = require('../models/GuildConfig');
const { success, error, info, Colors } = require('./embeds');
const logger = require('./logger');

class TicketManager {
  constructor(client) {
    this.client = client;
  }

  async createTicket(ctx, category = 'general', reason) {
    const isSlash = ctx.isChatInputCommand?.();
    const guild = ctx.guild;
    const user = isSlash ? ctx.user : ctx.author;

    const config = await GuildConfig.findOne({ guildId: guild.id });
    if (!config?.ticketCategory) {
      return replyTo(ctx, isSlash, { embeds: [error('Not Configured', 'Ticket system not set up. Ask an admin to run `/ticketsetup`.')] });
    }

    // Check for existing open ticket
    const existing = await Ticket.findOne({ guildId: guild.id, userId: user.id, status: 'open' });
    if (existing) {
      return replyTo(ctx, isSlash, { embeds: [error('Existing Ticket', `You already have an open ticket: <#${existing.channelId}>`)] });
    }

    const category_channel = guild.channels.cache.get(config.ticketCategory);
    if (!category_channel) return replyTo(ctx, isSlash, { embeds: [error('Config Error', 'Ticket category channel not found.')] });

    // Get next ticket number
    const lastTicket = await Ticket.findOne({ guildId: guild.id }).sort({ ticketNumber: -1 });
    const ticketNumber = (lastTicket?.ticketNumber || 0) + 1;

    // Create channel
    const ticketChannel = await guild.channels.create({
      name: `ticket-${String(ticketNumber).padStart(4, '0')}`,
      type: ChannelType.GuildText,
      parent: category_channel.id,
      topic: `Ticket #${ticketNumber} | ${user.tag} | Category: ${category}`,
      permissionOverwrites: [
        { id: guild.id, deny: [PermissionFlagsBits.ViewChannel] },
        { id: user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.AttachFiles] },
        { id: guild.members.me.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ManageChannels] },
        ...(config.ticketSupportRole ? [{
          id: config.ticketSupportRole,
          allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages],
        }] : []),
      ],
    });

    // Save to DB
    await Ticket.create({
      guildId: guild.id,
      channelId: ticketChannel.id,
      userId: user.id,
      ticketNumber,
      category,
      reason: reason || 'No reason provided',
      participants: [user.id],
    });

    // Send welcome embed in ticket channel
    const embed = new EmbedBuilder()
      .setColor(Colors.TICKET)
      .setTitle(`🎫 Ticket #${String(ticketNumber).padStart(4, '0')}`)
      .setDescription(`Welcome ${user}!\n\nPlease describe your issue in detail and a staff member will assist you shortly.\n\n**Category:** ${category}\n**Reason:** ${reason || 'Not specified'}`)
      .setFooter({ text: `Ticket created by ${user.tag}` })
      .setTimestamp();

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('ticket_close').setLabel('Close Ticket').setEmoji('🔒').setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId('ticket_claim').setLabel('Claim').setEmoji('👋').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('ticket_transcript').setLabel('Transcript').setEmoji('📄').setStyle(ButtonStyle.Secondary),
    );

    await ticketChannel.send({
      content: `${user}${config.ticketSupportRole ? ` <@&${config.ticketSupportRole}>` : ''}`,
      embeds: [embed],
      components: [row],
    });

    return replyTo(ctx, isSlash, {
      embeds: [success('Ticket Created', `Your ticket has been created: ${ticketChannel}`)],
      ephemeral: true,
    });
  }

  async closeTicket(ctx) {
    const isSlash = ctx.isChatInputCommand?.();
    const channel = ctx.channel;
    const user = isSlash ? ctx.user : ctx.author;

    const ticket = await Ticket.findOne({ channelId: channel.id });
    if (!ticket) return replyTo(ctx, isSlash, { embeds: [error('Not a Ticket', 'This command can only be used in a ticket channel.')] });
    if (ticket.status === 'closed') return replyTo(ctx, isSlash, { embeds: [error('Already Closed', 'This ticket is already closed.')] });

    await Ticket.findOneAndUpdate({ channelId: channel.id }, { status: 'closed', closedAt: new Date(), closedBy: user.id });

    const embed = new EmbedBuilder()
      .setColor(Colors.ERROR)
      .setTitle('🔒 Ticket Closed')
      .setDescription(`This ticket has been closed by ${user}.\n\nThe channel will be deleted in **10 seconds**.`)
      .setTimestamp();

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('ticket_reopen').setLabel('Reopen').setEmoji('🔓').setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId('ticket_delete').setLabel('Delete').setEmoji('🗑️').setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId('ticket_transcript').setLabel('Transcript').setEmoji('📄').setStyle(ButtonStyle.Secondary),
    );

    await channel.send({ embeds: [embed], components: [row] });
    if (isSlash) await ctx.reply({ embeds: [success('Closing Ticket', 'Ticket will be deleted in 10 seconds.')], ephemeral: true });

    setTimeout(async () => {
      await this.logTicketClose(ticket, user);
      channel.delete().catch(() => {});
    }, 10000);
  }

  async claimTicket(ctx) {
    const isSlash = ctx.isChatInputCommand?.();
    const channel = ctx.channel;
    const user = isSlash ? ctx.user : ctx.author;

    const ticket = await Ticket.findOne({ channelId: channel.id });
    if (!ticket) return replyTo(ctx, isSlash, { embeds: [error('Not a Ticket', 'This is not a ticket channel.')] });
    if (ticket.claimedBy) return replyTo(ctx, isSlash, { embeds: [error('Already Claimed', `This ticket has already been claimed by <@${ticket.claimedBy}>.`)] });

    await Ticket.findOneAndUpdate({ channelId: channel.id }, { claimedBy: user.id, status: 'claimed' });
    await channel.setName(`claimed-${channel.name}`).catch(() => {});

    return replyTo(ctx, isSlash, { embeds: [success('Ticket Claimed', `${user} has claimed this ticket and will assist you shortly.`)] });
  }

  async reopenTicket(ctx) {
    const isSlash = ctx.isChatInputCommand?.();
    const channel = ctx.channel;

    const ticket = await Ticket.findOne({ channelId: channel.id });
    if (!ticket) return replyTo(ctx, isSlash, { embeds: [error('Not a Ticket', 'This is not a ticket channel.')] });

    const ticketUser = await this.client.users.fetch(ticket.userId).catch(() => null);
    if (ticketUser) {
      await channel.permissionOverwrites.edit(ticketUser, { ViewChannel: true, SendMessages: true });
    }

    await Ticket.findOneAndUpdate({ channelId: channel.id }, { status: 'open', closedAt: null, closedBy: null });

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('ticket_close').setLabel('Close').setEmoji('🔒').setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId('ticket_claim').setLabel('Claim').setEmoji('👋').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('ticket_transcript').setLabel('Transcript').setEmoji('📄').setStyle(ButtonStyle.Secondary),
    );

    return replyTo(ctx, isSlash, { embeds: [success('Ticket Reopened', 'This ticket has been reopened.')], components: [row] });
  }

  async deleteTicket(ctx) {
    const isSlash = ctx.isChatInputCommand?.();
    const channel = ctx.channel;

    const ticket = await Ticket.findOne({ channelId: channel.id });
    if (!ticket) return replyTo(ctx, isSlash, { embeds: [error('Not a Ticket', 'This is not a ticket channel.')] });

    await this.generateTranscriptFile(ticket, channel);
    await channel.delete('Ticket deleted').catch(() => {});
  }

  async generateTranscript(ctx) {
    const isSlash = ctx.isChatInputCommand?.();
    const channel = ctx.channel;

    const ticket = await Ticket.findOne({ channelId: channel.id });
    if (!ticket) return replyTo(ctx, isSlash, { embeds: [error('Not a Ticket', 'This is not a ticket channel.')] });

    if (isSlash) await ctx.deferReply({ ephemeral: true });

    const messages = await this.fetchAllMessages(channel);
    const content = this.buildTranscript(ticket, messages);
    const buffer = Buffer.from(content, 'utf-8');
    const attachment = new AttachmentBuilder(buffer, { name: `transcript-${ticket.ticketNumber}.txt` });

    try {
      const ticketUser = await this.client.users.fetch(ticket.userId).catch(() => null);
      if (ticketUser) {
        await ticketUser.send({ content: `📄 Here is your ticket transcript for **Ticket #${ticket.ticketNumber}**:`, files: [attachment] }).catch(() => {});
      }
    } catch (_) {}

    return replyTo(ctx, isSlash, {
      embeds: [success('Transcript Generated', 'The transcript has been sent to the ticket creator\'s DMs.')],
      files: [new AttachmentBuilder(buffer, { name: `transcript-${ticket.ticketNumber}.txt` })],
      ephemeral: true,
    });
  }

  async fetchAllMessages(channel) {
    const messages = [];
    let before = null;
    while (true) {
      const batch = await channel.messages.fetch({ limit: 100, before });
      if (!batch.size) break;
      messages.push(...batch.values());
      before = batch.last().id;
      if (batch.size < 100) break;
    }
    return messages.sort((a, b) => a.createdTimestamp - b.createdTimestamp);
  }

  buildTranscript(ticket, messages) {
    const lines = [
      `═══════════════════════════════════════`,
      `  TICKET TRANSCRIPT`,
      `═══════════════════════════════════════`,
      `Ticket #${ticket.ticketNumber}`,
      `Category: ${ticket.category}`,
      `Created by: <@${ticket.userId}>`,
      `Created at: ${ticket.createdAt?.toISOString() || 'Unknown'}`,
      `Status: ${ticket.status}`,
      `═══════════════════════════════════════`,
      '',
      ...messages.map(m => {
        const time = m.createdAt.toISOString();
        const author = m.author.tag;
        const content = m.content || '[embed/attachment]';
        return `[${time}] ${author}: ${content}`;
      }),
      '',
      `═══════════════════════════════════════`,
      `End of transcript`,
    ];
    return lines.join('\n');
  }

  async logTicketClose(ticket, closer) {
    try {
      const guild = this.client.guilds.cache.get(ticket.guildId);
      const config = await GuildConfig.findOne({ guildId: ticket.guildId });
      if (!config?.ticketLogChannel || !guild) return;

      const logChannel = guild.channels.cache.get(config.ticketLogChannel);
      if (!logChannel) return;

      const embed = new EmbedBuilder()
        .setColor(Colors.ERROR)
        .setTitle('🔒 Ticket Closed')
        .addFields(
          { name: 'Ticket', value: `#${ticket.ticketNumber}`, inline: true },
          { name: 'User', value: `<@${ticket.userId}>`, inline: true },
          { name: 'Closed by', value: `<@${closer.id}>`, inline: true },
          { name: 'Category', value: ticket.category || 'General', inline: true },
        )
        .setTimestamp();

      await logChannel.send({ embeds: [embed] });
    } catch (_) {}
  }

  async generateTranscriptFile(ticket, channel) {
    try {
      const messages = await this.fetchAllMessages(channel);
      const content = this.buildTranscript(ticket, messages);
      const buffer = Buffer.from(content, 'utf-8');
      const attachment = new AttachmentBuilder(buffer, { name: `transcript-${ticket.ticketNumber}.txt` });

      const guild = this.client.guilds.cache.get(ticket.guildId);
      const config = await GuildConfig.findOne({ guildId: ticket.guildId });
      if (config?.ticketLogChannel) {
        const logChannel = guild?.channels.cache.get(config.ticketLogChannel);
        if (logChannel) {
          await logChannel.send({
            embeds: [new EmbedBuilder().setColor(Colors.INFO).setTitle(`📄 Transcript — Ticket #${ticket.ticketNumber}`)],
            files: [attachment],
          });
        }
      }

      const user = await this.client.users.fetch(ticket.userId).catch(() => null);
      if (user) {
        await user.send({ content: `📄 Transcript for your ticket #${ticket.ticketNumber}:`, files: [attachment] }).catch(() => {});
      }
    } catch (err) {
      logger.error('Transcript generation error:', err);
    }
  }

  handleCategorySelect(interaction) {
    const category = interaction.values[0];
    return this.createTicket(interaction, category);
  }

  handleTicketReason(interaction, category) {
    const reason = interaction.fields.getTextInputValue('ticket_reason_input');
    return this.createTicket(interaction, category, reason);
  }
}

const replyTo = (ctx, isSlash, payload) => {
  if (isSlash) {
    if (ctx.deferred) return ctx.editReply(payload);
    return ctx.reply(payload);
  }
  return ctx.reply(payload);
};

module.exports = TicketManager;
