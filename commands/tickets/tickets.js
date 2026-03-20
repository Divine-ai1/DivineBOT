// ============================================================
//  commands/tickets/tickets.js  +  utils/ticketManager.js logic
//  Full ticket system with categories, transcripts, and more
// ============================================================

const {
  SlashCommandBuilder, EmbedBuilder, ActionRowBuilder,
  ButtonBuilder, ButtonStyle, ModalBuilder, TextInputBuilder,
  TextInputStyle, PermissionFlagsBits, ChannelType, StringSelectMenuBuilder,
} = require('discord.js');
const { success, error, info, Colors } = require('../../utils/embeds');
const { Ticket } = require('../../models/index');
const GuildConfig = require('../../models/GuildConfig');
const path = require('path');
const fs = require('fs');

// ─── TICKET SETUP ─────────────────────────────────────────────
const ticketsetup = {
  name: 'ticketsetup',
  aliases: ['setupticket', 'setuptickets'],
  description: 'Set up the ticket system',
  guildOnly: true,
  userPerms: [PermissionFlagsBits.ManageGuild],
  data: new SlashCommandBuilder()
    .setName('ticketsetup')
    .setDescription('Set up the ticket system')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addChannelOption(o => o.setName('channel').setDescription('Channel for ticket panel').setRequired(true))
    .addChannelOption(o => o.setName('category').setDescription('Category for ticket channels').setRequired(true))
    .addRoleOption(o => o.setName('support_role').setDescription('Support team role').setRequired(true))
    .addChannelOption(o => o.setName('log_channel').setDescription('Ticket log channel')),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    if (!isSlash) return ctx.reply({ embeds: [error('Slash Only', 'Use `/ticketsetup` for this command.')] });

    const channel    = ctx.options.getChannel('channel');
    const category   = ctx.options.getChannel('category');
    const supportRole= ctx.options.getRole('support_role');
    const logChannel = ctx.options.getChannel('log_channel');

    await GuildConfig.findOneAndUpdate(
      { guildId: ctx.guild.id },
      {
        $set: {
          ticketCategory: category.id,
          ticketLogChannel: logChannel?.id,
          ticketSupportRole: supportRole.id,
        }
      },
      { upsert: true }
    );

    const embed = new EmbedBuilder()
      .setColor(Colors.TICKET)
      .setTitle('🎫 Support Tickets')
      .setDescription('Need help? Click the button below to open a support ticket.\n\n📌 Please describe your issue in detail after opening a ticket.')
      .addFields(
        { name: '📋 Categories', value: '🔧 General Support\n💰 Billing\n🐛 Bug Report\n💡 Other', inline: false }
      )
      .setFooter({ text: ctx.guild.name });

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('ticket_create:general')
        .setLabel('Open Ticket')
        .setEmoji('🎫')
        .setStyle(ButtonStyle.Primary),
    );

    const selectRow = new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId('ticket_category')
        .setPlaceholder('Select ticket category')
        .addOptions([
          { label: 'General Support', value: 'general', emoji: '🔧', description: 'General help and questions' },
          { label: 'Billing', value: 'billing', emoji: '💰', description: 'Payment and subscription issues' },
          { label: 'Bug Report', value: 'bug', emoji: '🐛', description: 'Report a bug or issue' },
          { label: 'Other', value: 'other', emoji: '💡', description: 'Anything else' },
        ])
    );

    await channel.send({ embeds: [embed], components: [selectRow, row] });
    return ctx.reply({ embeds: [success('Ticket System Setup', `Panel sent to ${channel}. Category: ${category}`)], ephemeral: true });
  }
};

// ─── TICKET (manual create) ───────────────────────────────────
const ticket = {
  name: 'ticket',
  aliases: ['newticket', 'createticket'],
  description: 'Create a support ticket',
  guildOnly: true,
  data: new SlashCommandBuilder()
    .setName('ticket')
    .setDescription('Create a support ticket')
    .addStringOption(o => o.setName('reason').setDescription('Reason for ticket')),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    if (!client && !isSlash) client = arguments[2];
    const reason = isSlash ? (ctx.options.getString('reason') || 'No reason provided') : argsOrClient.join(' ') || 'No reason';
    return client.tickets.createTicket(ctx, 'general', reason);
  }
};

// ─── CLOSE ────────────────────────────────────────────────────
const close = {
  name: 'close',
  aliases: ['closeticket'],
  description: 'Close this ticket',
  guildOnly: true,
  data: new SlashCommandBuilder()
    .setName('close')
    .setDescription('Close this ticket')
    .addStringOption(o => o.setName('reason').setDescription('Reason for closing')),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    if (!client && !isSlash) client = arguments[2];
    return client.tickets.closeTicket(ctx);
  }
};

// ─── CLAIM ────────────────────────────────────────────────────
const claim = {
  name: 'claim',
  aliases: ['claimticket'],
  description: 'Claim this ticket as your own',
  guildOnly: true,
  data: new SlashCommandBuilder().setName('claim').setDescription('Claim this ticket'),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    if (!client && !isSlash) client = arguments[2];
    return client.tickets.claimTicket(ctx);
  }
};

// ─── TRANSCRIPT ───────────────────────────────────────────────
const transcript = {
  name: 'transcript',
  aliases: ['save', 'log'],
  description: 'Generate a transcript of this ticket',
  guildOnly: true,
  data: new SlashCommandBuilder().setName('transcript').setDescription('Generate a ticket transcript'),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    if (!client && !isSlash) client = arguments[2];
    return client.tickets.generateTranscript(ctx);
  }
};

// ─── ADD USER ─────────────────────────────────────────────────
const adduser = {
  name: 'adduser',
  aliases: ['tadd', 'ticketadd'],
  description: 'Add a user to this ticket',
  guildOnly: true,
  data: new SlashCommandBuilder()
    .setName('adduser')
    .setDescription('Add a user to this ticket')
    .addUserOption(o => o.setName('user').setDescription('User to add').setRequired(true)),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    if (!client && !isSlash) client = arguments[2];
    const target = isSlash ? ctx.options.getMember('user') : (ctx.mentions.members.first() || ctx.guild.members.cache.get(argsOrClient[0]));

    const ticketData = await Ticket.findOne({ channelId: ctx.channel.id });
    if (!ticketData) return replyTo(ctx, isSlash, { embeds: [error('Not a Ticket', 'This channel is not a ticket.')] });

    await ctx.channel.permissionOverwrites.edit(target, { ViewChannel: true, SendMessages: true });
    await Ticket.findOneAndUpdate({ channelId: ctx.channel.id }, { $addToSet: { participants: target.id } });

    return replyTo(ctx, isSlash, { embeds: [success('User Added', `${target} has been added to the ticket.`)] });
  }
};

// ─── REMOVE USER ──────────────────────────────────────────────
const removeuser = {
  name: 'removeuser',
  aliases: ['tremove', 'ticketremove'],
  description: 'Remove a user from this ticket',
  guildOnly: true,
  data: new SlashCommandBuilder()
    .setName('removeuser')
    .setDescription('Remove a user from this ticket')
    .addUserOption(o => o.setName('user').setDescription('User to remove').setRequired(true)),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    if (!client && !isSlash) client = arguments[2];
    const target = isSlash ? ctx.options.getMember('user') : (ctx.mentions.members.first() || ctx.guild.members.cache.get(argsOrClient[0]));

    const ticketData = await Ticket.findOne({ channelId: ctx.channel.id });
    if (!ticketData) return replyTo(ctx, isSlash, { embeds: [error('Not a Ticket', 'This channel is not a ticket.')] });

    await ctx.channel.permissionOverwrites.delete(target);
    await Ticket.findOneAndUpdate({ channelId: ctx.channel.id }, { $pull: { participants: target.id } });

    return replyTo(ctx, isSlash, { embeds: [success('User Removed', `${target} has been removed from the ticket.`)] });
  }
};

// ─── TICKETLIST ───────────────────────────────────────────────
const ticketlist = {
  name: 'ticketlist',
  aliases: ['tickets', 'tlist'],
  description: 'List all open tickets',
  guildOnly: true,
  userPerms: [PermissionFlagsBits.ManageGuild],
  data: new SlashCommandBuilder()
    .setName('ticketlist')
    .setDescription('List all open tickets')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const openTickets = await Ticket.find({ guildId: ctx.guild.id, status: 'open' });

    if (!openTickets.length) return replyTo(ctx, isSlash, { embeds: [info('No Open Tickets', 'There are no open tickets.')] });

    const embed = new EmbedBuilder()
      .setColor(Colors.TICKET)
      .setTitle('🎫 Open Tickets')
      .setDescription(openTickets.map(t => `**#${t.ticketNumber}** — <@${t.userId}> — ${t.category || 'General'} — <#${t.channelId}>`).join('\n'))
      .setFooter({ text: `${openTickets.length} open tickets` });

    return replyTo(ctx, isSlash, { embeds: [embed] });
  }
};

const replyTo = (ctx, isSlash, payload) => {
  if (isSlash) {
    if (ctx.deferred) return ctx.editReply(payload);
    return ctx.reply(payload);
  }
  return ctx.reply(payload);
};

module.exports = { ticketsetup, ticket, close, claim, transcript, adduser, removeuser, ticketlist };
