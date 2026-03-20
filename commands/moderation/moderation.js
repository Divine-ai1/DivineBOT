// ============================================================
//  commands/moderation/moderation.js
//  All moderation commands (ban, kick, mute, warn, etc.)
// ============================================================

const {
  SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder,
  ActionRowBuilder, ButtonBuilder, ButtonStyle,
} = require('discord.js');
const { success, error, warning, modlog } = require('../../utils/embeds');
const { canModerate } = require('../../utils/permissions');
const { Case, Timer, User } = require('../../models/index');
const GuildConfig = require('../../models/GuildConfig');
const ms = require('ms');

// ─── Helper: Log mod action ──────────────────────────────────
const logAction = async (guild, embed, config) => {
  try {
    if (!config?.modLogChannel) return;
    const channel = guild.channels.cache.get(config.modLogChannel);
    channel?.send({ embeds: [embed] });
  } catch (_) {}
};

const nextCase = async (guildId) => {
  const last = await Case.findOne({ guildId }).sort({ caseNumber: -1 });
  return (last?.caseNumber || 0) + 1;
};

// ─── BAN ─────────────────────────────────────────────────────
const ban = {
  name: 'ban',
  aliases: ['b'],
  description: 'Ban a member from the server',
  guildOnly: true,
  userPerms: [PermissionFlagsBits.BanMembers],
  cooldown: 5,
  data: new SlashCommandBuilder()
    .setName('ban')
    .setDescription('Ban a member from the server')
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .addUserOption(o => o.setName('user').setDescription('User to ban').setRequired(true))
    .addStringOption(o => o.setName('reason').setDescription('Reason for ban'))
    .addIntegerOption(o => o.setName('days').setDescription('Delete message history (days)').setMinValue(0).setMaxValue(7))
    .addStringOption(o => o.setName('duration').setDescription('Temp ban duration (e.g. 7d, 24h)')),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const guild = isSlash ? ctx.guild : ctx.guild;
    const moderator = isSlash ? ctx.member : ctx.member;

    let target, reason, days, duration;
    if (isSlash) {
      target = ctx.options.getMember('user');
      reason = ctx.options.getString('reason') || 'No reason provided';
      days   = ctx.options.getInteger('days') || 0;
      duration = ctx.options.getString('duration');
    } else {
      const args = argsOrClient;
      client = arguments[2];
      const mention = args[0];
      target = ctx.mentions.members.first() || guild.members.cache.get(mention);
      reason = args.slice(1).join(' ') || 'No reason provided';
      days = 0;
    }

    if (!target) return reply(ctx, isSlash, { embeds: [error('User Not Found', 'Could not find that member.')] });
    if (!canModerate(moderator, target)) return reply(ctx, isSlash, { embeds: [error('Hierarchy Error', 'You cannot moderate this member.')] });
    if (!canModerate(guild.members.me, target)) return reply(ctx, isSlash, { embeds: [error('Bot Hierarchy Error', 'I cannot ban this member.')] });

    const config = await GuildConfig.findOne({ guildId: guild.id });
    const caseNum = await nextCase(guild.id);
    const expiresAt = duration ? new Date(Date.now() + ms(duration)) : null;

    try {
      await target.send({ embeds: [warning('You have been banned', `**Server:** ${guild.name}\n**Reason:** ${reason}${duration ? `\n**Duration:** ${duration}` : ''}`)] }).catch(() => {});
      await guild.bans.create(target.user, { reason: `[Case #${caseNum}] ${reason}`, deleteMessageDays: days });

      await Case.create({ guildId: guild.id, caseNumber: caseNum, type: 'ban', userId: target.id, moderatorId: moderator.id, reason, duration: expiresAt ? ms(duration) : null, expiresAt });
      if (expiresAt) await Timer.create({ guildId: guild.id, userId: target.id, type: 'ban', expiresAt });

      const embed = success('Member Banned', `**${target.user.tag}** has been banned.\n**Reason:** ${reason}${duration ? `\n**Duration:** ${duration}` : ''}\n**Case:** #${caseNum}`);
      await logAction(guild, modlog('Ban', moderator.user, target.user, reason, { 'Case': `#${caseNum}`, ...(duration ? { Duration: duration } : {}) }), config);
      return reply(ctx, isSlash, { embeds: [embed] });
    } catch (err) {
      return reply(ctx, isSlash, { embeds: [error('Ban Failed', err.message)] });
    }
  }
};

// ─── UNBAN ────────────────────────────────────────────────────
const unban = {
  name: 'unban',
  aliases: ['ub'],
  description: 'Unban a user from the server',
  guildOnly: true,
  userPerms: [PermissionFlagsBits.BanMembers],
  data: new SlashCommandBuilder()
    .setName('unban')
    .setDescription('Unban a user from the server')
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .addStringOption(o => o.setName('user_id').setDescription('User ID to unban').setRequired(true))
    .addStringOption(o => o.setName('reason').setDescription('Reason for unban')),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const guild = ctx.guild;
    const moderator = ctx.member;
    const userId = isSlash ? ctx.options.getString('user_id') : argsOrClient[0];
    const reason = isSlash ? (ctx.options.getString('reason') || 'No reason provided') : argsOrClient.slice(1).join(' ') || 'No reason provided';
    if (!client && !isSlash) client = arguments[2];

    try {
      const ban = await guild.bans.fetch(userId).catch(() => null);
      if (!ban) return reply(ctx, isSlash, { embeds: [error('Not Banned', 'That user is not banned.')] });

      await guild.bans.remove(userId, reason);
      const config = await GuildConfig.findOne({ guildId: guild.id });
      const caseNum = await nextCase(guild.id);
      await Case.create({ guildId: guild.id, caseNumber: caseNum, type: 'unban', userId, moderatorId: moderator.id, reason });
      await logAction(guild, modlog('Unban', moderator.user, { tag: ban.user.tag, id: userId }, reason, { Case: `#${caseNum}` }), config);
      return reply(ctx, isSlash, { embeds: [success('User Unbanned', `**${ban.user.tag}** has been unbanned.\n**Case:** #${caseNum}`)] });
    } catch (e) {
      return reply(ctx, isSlash, { embeds: [error('Unban Failed', e.message)] });
    }
  }
};

// ─── KICK ─────────────────────────────────────────────────────
const kick = {
  name: 'kick',
  aliases: ['k'],
  description: 'Kick a member from the server',
  guildOnly: true,
  userPerms: [PermissionFlagsBits.KickMembers],
  data: new SlashCommandBuilder()
    .setName('kick')
    .setDescription('Kick a member from the server')
    .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers)
    .addUserOption(o => o.setName('user').setDescription('Member to kick').setRequired(true))
    .addStringOption(o => o.setName('reason').setDescription('Reason for kick')),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const guild = ctx.guild;
    const moderator = ctx.member;
    const target = isSlash ? ctx.options.getMember('user') : (ctx.mentions.members.first() || guild.members.cache.get(argsOrClient[0]));
    const reason = isSlash ? (ctx.options.getString('reason') || 'No reason') : argsOrClient.slice(1).join(' ') || 'No reason';
    if (!client && !isSlash) client = arguments[2];

    if (!target) return reply(ctx, isSlash, { embeds: [error('Not Found', 'Member not found.')] });
    if (!canModerate(moderator, target)) return reply(ctx, isSlash, { embeds: [error('Hierarchy', 'Cannot moderate this member.')] });

    const config = await GuildConfig.findOne({ guildId: guild.id });
    const caseNum = await nextCase(guild.id);
    await target.send({ embeds: [warning('You were kicked', `**Server:** ${guild.name}\n**Reason:** ${reason}`)] }).catch(() => {});
    await target.kick(reason);
    await Case.create({ guildId: guild.id, caseNumber: caseNum, type: 'kick', userId: target.id, moderatorId: moderator.id, reason });
    await logAction(guild, modlog('Kick', moderator.user, target.user, reason, { Case: `#${caseNum}` }), config);
    return reply(ctx, isSlash, { embeds: [success('Member Kicked', `**${target.user.tag}** kicked.\n**Reason:** ${reason}\n**Case:** #${caseNum}`)] });
  }
};

// ─── MUTE (Timeout) ───────────────────────────────────────────
const mute = {
  name: 'mute',
  aliases: ['timeout', 'to'],
  description: 'Timeout (mute) a member',
  guildOnly: true,
  userPerms: [PermissionFlagsBits.ModerateMembers],
  data: new SlashCommandBuilder()
    .setName('mute')
    .setDescription('Timeout (mute) a member')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption(o => o.setName('user').setDescription('Member to mute').setRequired(true))
    .addStringOption(o => o.setName('duration').setDescription('Duration (e.g. 10m, 1h, 1d)').setRequired(true))
    .addStringOption(o => o.setName('reason').setDescription('Reason')),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const guild = ctx.guild;
    const moderator = ctx.member;
    const target = isSlash ? ctx.options.getMember('user') : (ctx.mentions.members.first() || guild.members.cache.get(argsOrClient[0]));
    const durationStr = isSlash ? ctx.options.getString('duration') : argsOrClient[1];
    const reason = isSlash ? (ctx.options.getString('reason') || 'No reason') : argsOrClient.slice(2).join(' ') || 'No reason';
    if (!client && !isSlash) client = arguments[2];

    if (!target) return reply(ctx, isSlash, { embeds: [error('Not Found', 'Member not found.')] });
    if (!canModerate(moderator, target)) return reply(ctx, isSlash, { embeds: [error('Hierarchy', 'Cannot moderate this member.')] });

    const duration = ms(durationStr);
    if (!duration || duration > 28 * 24 * 60 * 60 * 1000)
      return reply(ctx, isSlash, { embeds: [error('Invalid Duration', 'Duration must be between 1s and 28d.')] });

    const config = await GuildConfig.findOne({ guildId: guild.id });
    const caseNum = await nextCase(guild.id);
    await target.timeout(duration, reason);
    await Case.create({ guildId: guild.id, caseNumber: caseNum, type: 'mute', userId: target.id, moderatorId: moderator.id, reason, duration, expiresAt: new Date(Date.now() + duration) });
    await logAction(guild, modlog('Mute', moderator.user, target.user, reason, { Duration: durationStr, Case: `#${caseNum}` }), config);
    return reply(ctx, isSlash, { embeds: [success('Member Muted', `**${target.user.tag}** muted for **${durationStr}**.\n**Reason:** ${reason}`)] });
  }
};

// ─── UNMUTE ───────────────────────────────────────────────────
const unmute = {
  name: 'unmute',
  aliases: ['untimeout'],
  description: 'Remove timeout from a member',
  guildOnly: true,
  userPerms: [PermissionFlagsBits.ModerateMembers],
  data: new SlashCommandBuilder()
    .setName('unmute')
    .setDescription('Remove timeout from a member')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption(o => o.setName('user').setDescription('Member to unmute').setRequired(true))
    .addStringOption(o => o.setName('reason').setDescription('Reason')),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const guild = ctx.guild;
    const moderator = ctx.member;
    const target = isSlash ? ctx.options.getMember('user') : (ctx.mentions.members.first() || guild.members.cache.get(argsOrClient[0]));
    const reason = isSlash ? (ctx.options.getString('reason') || 'No reason') : argsOrClient.slice(1).join(' ') || 'No reason';
    if (!client && !isSlash) client = arguments[2];

    if (!target) return reply(ctx, isSlash, { embeds: [error('Not Found', 'Member not found.')] });
    if (!target.isCommunicationDisabled()) return reply(ctx, isSlash, { embeds: [warning('Not Muted', 'This member is not muted.')] });

    await target.timeout(null, reason);
    const config = await GuildConfig.findOne({ guildId: guild.id });
    await logAction(guild, modlog('Unmute', moderator.user, target.user, reason), config);
    return reply(ctx, isSlash, { embeds: [success('Member Unmuted', `**${target.user.tag}** has been unmuted.`)] });
  }
};

// ─── WARN ─────────────────────────────────────────────────────
const warn = {
  name: 'warn',
  aliases: ['w'],
  description: 'Warn a member',
  guildOnly: true,
  userPerms: [PermissionFlagsBits.ModerateMembers],
  data: new SlashCommandBuilder()
    .setName('warn')
    .setDescription('Warn a member')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption(o => o.setName('user').setDescription('Member to warn').setRequired(true))
    .addStringOption(o => o.setName('reason').setDescription('Reason').setRequired(true)),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const guild = ctx.guild;
    const moderator = ctx.member;
    const target = isSlash ? ctx.options.getMember('user') : (ctx.mentions.members.first() || guild.members.cache.get(argsOrClient[0]));
    const reason = isSlash ? ctx.options.getString('reason') : argsOrClient.slice(1).join(' ') || 'No reason';
    if (!client && !isSlash) client = arguments[2];

    if (!target) return reply(ctx, isSlash, { embeds: [error('Not Found', 'Member not found.')] });

    const config = await GuildConfig.findOne({ guildId: guild.id });
    const caseNum = await nextCase(guild.id);
    await User.findOneAndUpdate(
      { userId: target.id, guildId: guild.id },
      { $push: { warnings: { reason, moderator: moderator.id, date: new Date() } } },
      { upsert: true }
    );
    await Case.create({ guildId: guild.id, caseNumber: caseNum, type: 'warn', userId: target.id, moderatorId: moderator.id, reason });
    await target.send({ embeds: [warning('Warning Received', `**Server:** ${guild.name}\n**Reason:** ${reason}`)] }).catch(() => {});
    await logAction(guild, modlog('Warn', moderator.user, target.user, reason, { Case: `#${caseNum}` }), config);
    return reply(ctx, isSlash, { embeds: [success('Member Warned', `**${target.user.tag}** warned.\n**Reason:** ${reason}\n**Case:** #${caseNum}`)] });
  }
};

// ─── WARNINGS ─────────────────────────────────────────────────
const warnings = {
  name: 'warnings',
  aliases: ['warns', 'infractions'],
  description: 'View warnings for a member',
  guildOnly: true,
  data: new SlashCommandBuilder()
    .setName('warnings')
    .setDescription('View warnings for a member')
    .addUserOption(o => o.setName('user').setDescription('Member').setRequired(true)),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const guild = ctx.guild;
    const target = isSlash ? ctx.options.getUser('user') : (ctx.mentions.users.first() || { id: argsOrClient[0] });
    if (!client && !isSlash) client = arguments[2];

    const userData = await User.findOne({ userId: target.id, guildId: guild.id });
    const warns = userData?.warnings || [];

    if (!warns.length) return reply(ctx, isSlash, { embeds: [success('No Warnings', `**${target.tag || target.id}** has no warnings.`)] });

    const embed = new EmbedBuilder()
      .setTitle(`⚠️ Warnings for ${target.tag || target.id}`)
      .setColor(0xFEE75C)
      .setDescription(warns.slice(-10).map((w, i) => `**${i + 1}.** ${w.reason} — <t:${Math.floor(w.date / 1000)}:R>`).join('\n'))
      .setFooter({ text: `Total: ${warns.length} warnings` });

    return reply(ctx, isSlash, { embeds: [embed] });
  }
};

// ─── CLEAR WARNINGS ───────────────────────────────────────────
const clearwarnings = {
  name: 'clearwarnings',
  aliases: ['clearwarns', 'delwarns'],
  description: 'Clear all warnings for a member',
  guildOnly: true,
  userPerms: [PermissionFlagsBits.ModerateMembers],
  data: new SlashCommandBuilder()
    .setName('clearwarnings')
    .setDescription('Clear all warnings for a member')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption(o => o.setName('user').setDescription('Member').setRequired(true)),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const guild = ctx.guild;
    const target = isSlash ? ctx.options.getUser('user') : (ctx.mentions.users.first() || { id: argsOrClient[0] });
    if (!client && !isSlash) client = arguments[2];

    await User.findOneAndUpdate({ userId: target.id, guildId: guild.id }, { $set: { warnings: [] } });
    return reply(ctx, isSlash, { embeds: [success('Warnings Cleared', `All warnings for **${target.tag || target.id}** have been cleared.`)] });
  }
};

// ─── SOFTBAN ──────────────────────────────────────────────────
const softban = {
  name: 'softban',
  aliases: ['sb'],
  description: 'Ban then immediately unban to delete messages',
  guildOnly: true,
  userPerms: [PermissionFlagsBits.BanMembers],
  data: new SlashCommandBuilder()
    .setName('softban')
    .setDescription('Ban and immediately unban (clears messages)')
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .addUserOption(o => o.setName('user').setDescription('Member to softban').setRequired(true))
    .addStringOption(o => o.setName('reason').setDescription('Reason')),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const guild = ctx.guild;
    const moderator = ctx.member;
    const target = isSlash ? ctx.options.getMember('user') : (ctx.mentions.members.first() || guild.members.cache.get(argsOrClient[0]));
    const reason = isSlash ? (ctx.options.getString('reason') || 'No reason') : argsOrClient.slice(1).join(' ') || 'No reason';
    if (!client && !isSlash) client = arguments[2];

    if (!target) return reply(ctx, isSlash, { embeds: [error('Not Found', 'Member not found.')] });
    if (!canModerate(moderator, target)) return reply(ctx, isSlash, { embeds: [error('Hierarchy', 'Cannot moderate this member.')] });

    await guild.bans.create(target.user, { reason, deleteMessageDays: 7 });
    await guild.bans.remove(target.user, 'Softban — auto-unban');
    const config = await GuildConfig.findOne({ guildId: guild.id });
    const caseNum = await nextCase(guild.id);
    await Case.create({ guildId: guild.id, caseNumber: caseNum, type: 'softban', userId: target.id, moderatorId: moderator.id, reason });
    await logAction(guild, modlog('Softban', moderator.user, target.user, reason, { Case: `#${caseNum}` }), config);
    return reply(ctx, isSlash, { embeds: [success('Softban Applied', `**${target.user.tag}** was softbanned (messages deleted, can rejoin).`)] });
  }
};

// ─── PURGE ────────────────────────────────────────────────────
const purge = {
  name: 'purge',
  aliases: ['clear', 'prune', 'delete'],
  description: 'Bulk delete messages',
  guildOnly: true,
  userPerms: [PermissionFlagsBits.ManageMessages],
  data: new SlashCommandBuilder()
    .setName('purge')
    .setDescription('Bulk delete messages')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addIntegerOption(o => o.setName('amount').setDescription('Number of messages (1–100)').setRequired(true).setMinValue(1).setMaxValue(100))
    .addUserOption(o => o.setName('user').setDescription('Filter by user'))
    .addStringOption(o => o.setName('filter').setDescription('Filter type').addChoices(
      { name: 'Bots only', value: 'bots' },
      { name: 'Humans only', value: 'humans' },
      { name: 'Has embeds', value: 'embeds' },
      { name: 'Has attachments', value: 'attachments' },
    )),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const channel = ctx.channel;
    const amount = isSlash ? ctx.options.getInteger('amount') : parseInt(argsOrClient[0]);
    const filterUser = isSlash ? ctx.options.getUser('user') : null;
    const filterType = isSlash ? ctx.options.getString('filter') : null;
    if (!client && !isSlash) client = arguments[2];

    if (isNaN(amount) || amount < 1 || amount > 100)
      return reply(ctx, isSlash, { embeds: [error('Invalid Amount', 'Amount must be 1–100.')] });

    if (isSlash) await ctx.deferReply({ ephemeral: true });

    let messages = await channel.messages.fetch({ limit: 100 });
    messages = messages.filter(m => Date.now() - m.createdTimestamp < 14 * 24 * 60 * 60 * 1000); // Discord limit

    if (filterUser) messages = messages.filter(m => m.author.id === filterUser.id);
    if (filterType === 'bots') messages = messages.filter(m => m.author.bot);
    if (filterType === 'humans') messages = messages.filter(m => !m.author.bot);
    if (filterType === 'embeds') messages = messages.filter(m => m.embeds.length > 0);
    if (filterType === 'attachments') messages = messages.filter(m => m.attachments.size > 0);

    messages = [...messages.values()].slice(0, amount);
    const deleted = await channel.bulkDelete(messages, true);

    const embed = success('Messages Deleted', `Deleted **${deleted.size}** message(s)${filterUser ? ` from **${filterUser.tag}**` : ''}.`);
    if (isSlash) return ctx.editReply({ embeds: [embed] });
    const msg = await ctx.reply({ embeds: [embed] });
    setTimeout(() => msg.delete().catch(() => {}), 5000);
  }
};

// ─── SLOWMODE ─────────────────────────────────────────────────
const slowmode = {
  name: 'slowmode',
  aliases: ['sm', 'slow'],
  description: 'Set channel slowmode',
  guildOnly: true,
  userPerms: [PermissionFlagsBits.ManageChannels],
  data: new SlashCommandBuilder()
    .setName('slowmode')
    .setDescription('Set channel slowmode')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
    .addIntegerOption(o => o.setName('seconds').setDescription('Slowmode in seconds (0 = off)').setRequired(true).setMinValue(0).setMaxValue(21600))
    .addChannelOption(o => o.setName('channel').setDescription('Channel (default: current)')),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const seconds = isSlash ? ctx.options.getInteger('seconds') : parseInt(argsOrClient[0]);
    const channel = (isSlash ? ctx.options.getChannel('channel') : null) || ctx.channel;
    if (!client && !isSlash) client = arguments[2];

    await channel.setRateLimitPerUser(seconds);
    return reply(ctx, isSlash, { embeds: [success('Slowmode Updated', seconds === 0 ? `Slowmode disabled in ${channel}.` : `Set slowmode to **${seconds}s** in ${channel}.`)] });
  }
};

// ─── LOCK / UNLOCK ────────────────────────────────────────────
const lock = {
  name: 'lock',
  aliases: ['lockdown'],
  description: 'Lock a channel',
  guildOnly: true,
  userPerms: [PermissionFlagsBits.ManageChannels],
  data: new SlashCommandBuilder()
    .setName('lock')
    .setDescription('Lock a channel')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
    .addChannelOption(o => o.setName('channel').setDescription('Channel to lock'))
    .addStringOption(o => o.setName('reason').setDescription('Reason')),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const channel = (isSlash ? ctx.options.getChannel('channel') : null) || ctx.channel;
    const reason = isSlash ? (ctx.options.getString('reason') || 'No reason') : argsOrClient[0] || 'No reason';
    if (!client && !isSlash) client = arguments[2];

    await channel.permissionOverwrites.edit(channel.guild.roles.everyone, { SendMessages: false }, { reason });
    return reply(ctx, isSlash, { embeds: [success('Channel Locked', `🔒 ${channel} has been locked.\n**Reason:** ${reason}`)] });
  }
};

const unlock = {
  name: 'unlock',
  aliases: ['unlockdown'],
  description: 'Unlock a channel',
  guildOnly: true,
  userPerms: [PermissionFlagsBits.ManageChannels],
  data: new SlashCommandBuilder()
    .setName('unlock')
    .setDescription('Unlock a channel')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
    .addChannelOption(o => o.setName('channel').setDescription('Channel to unlock')),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const channel = (isSlash ? ctx.options.getChannel('channel') : null) || ctx.channel;
    if (!client && !isSlash) client = arguments[2];

    await channel.permissionOverwrites.edit(channel.guild.roles.everyone, { SendMessages: null });
    return reply(ctx, isSlash, { embeds: [success('Channel Unlocked', `🔓 ${channel} has been unlocked.`)] });
  }
};

// ─── NICKNAME ─────────────────────────────────────────────────
const nickname = {
  name: 'nickname',
  aliases: ['nick', 'setnick'],
  description: 'Change a member\'s nickname',
  guildOnly: true,
  userPerms: [PermissionFlagsBits.ManageNicknames],
  data: new SlashCommandBuilder()
    .setName('nickname')
    .setDescription('Change a member\'s nickname')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageNicknames)
    .addUserOption(o => o.setName('user').setDescription('Member').setRequired(true))
    .addStringOption(o => o.setName('nickname').setDescription('New nickname (blank to reset)')),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const guild = ctx.guild;
    const target = isSlash ? ctx.options.getMember('user') : (ctx.mentions.members.first() || guild.members.cache.get(argsOrClient[0]));
    const nick = isSlash ? (ctx.options.getString('nickname') || null) : argsOrClient.slice(1).join(' ') || null;
    if (!client && !isSlash) client = arguments[2];

    if (!target) return reply(ctx, isSlash, { embeds: [error('Not Found', 'Member not found.')] });
    if (!canModerate(ctx.member, target)) return reply(ctx, isSlash, { embeds: [error('Hierarchy', 'Cannot moderate this member.')] });

    await target.setNickname(nick);
    return reply(ctx, isSlash, { embeds: [success('Nickname Updated', nick ? `Set nickname for **${target.user.tag}** to **${nick}**.` : `Reset nickname for **${target.user.tag}**.`)] });
  }
};

// ─── ROLE ADD/REMOVE ──────────────────────────────────────────
const role = {
  name: 'role',
  aliases: ['giverole', 'takerole'],
  description: 'Add or remove a role from a member',
  guildOnly: true,
  userPerms: [PermissionFlagsBits.ManageRoles],
  data: new SlashCommandBuilder()
    .setName('role')
    .setDescription('Add or remove a role from a member')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
    .addStringOption(o => o.setName('action').setDescription('Action').setRequired(true).addChoices(
      { name: 'Add', value: 'add' }, { name: 'Remove', value: 'remove' }, { name: 'Toggle', value: 'toggle' }
    ))
    .addUserOption(o => o.setName('user').setDescription('Member').setRequired(true))
    .addRoleOption(o => o.setName('role').setDescription('Role').setRequired(true)),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const guild = ctx.guild;
    const action = isSlash ? ctx.options.getString('action') : argsOrClient[0]?.toLowerCase();
    const target = isSlash ? ctx.options.getMember('user') : (ctx.mentions.members.first() || guild.members.cache.get(argsOrClient[1]));
    const roleObj = isSlash ? ctx.options.getRole('role') : (ctx.mentions.roles.first() || guild.roles.cache.get(argsOrClient[2]));
    if (!client && !isSlash) client = arguments[2];

    if (!target || !roleObj) return reply(ctx, isSlash, { embeds: [error('Not Found', 'Member or role not found.')] });
    if (roleObj.position >= guild.members.me.roles.highest.position) return reply(ctx, isSlash, { embeds: [error('Hierarchy', 'That role is above my highest role.')] });

    const hasRole = target.roles.cache.has(roleObj.id);
    const shouldAdd = action === 'add' || (action === 'toggle' && !hasRole);

    if (shouldAdd) await target.roles.add(roleObj);
    else await target.roles.remove(roleObj);

    return reply(ctx, isSlash, { embeds: [success('Role Updated', `${shouldAdd ? 'Added' : 'Removed'} ${roleObj} ${shouldAdd ? 'to' : 'from'} **${target.user.tag}**.`)] });
  }
};

// ─── CASES ────────────────────────────────────────────────────
const cases = {
  name: 'case',
  aliases: ['modcase'],
  description: 'View a moderation case',
  guildOnly: true,
  userPerms: [PermissionFlagsBits.ModerateMembers],
  data: new SlashCommandBuilder()
    .setName('case')
    .setDescription('View a moderation case')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addIntegerOption(o => o.setName('number').setDescription('Case number').setRequired(true)),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const guild = ctx.guild;
    const caseNum = isSlash ? ctx.options.getInteger('number') : parseInt(argsOrClient[0]);
    if (!client && !isSlash) client = arguments[2];

    const modCase = await Case.findOne({ guildId: guild.id, caseNumber: caseNum });
    if (!modCase) return reply(ctx, isSlash, { embeds: [error('Not Found', `Case #${caseNum} not found.`)] });

    const embed = new EmbedBuilder()
      .setTitle(`Case #${caseNum} — ${modCase.type.toUpperCase()}`)
      .setColor(0xEB459E)
      .addFields(
        { name: 'User', value: `<@${modCase.userId}> (${modCase.userId})`, inline: true },
        { name: 'Moderator', value: `<@${modCase.moderatorId}>`, inline: true },
        { name: 'Reason', value: modCase.reason || 'No reason', inline: false },
        ...(modCase.expiresAt ? [{ name: 'Expires', value: `<t:${Math.floor(modCase.expiresAt / 1000)}:R>`, inline: true }] : []),
      )
      .setTimestamp(modCase.createdAt);

    return reply(ctx, isSlash, { embeds: [embed] });
  }
};

// ─── MODLOG ───────────────────────────────────────────────────
const modhistory = {
  name: 'modlogs',
  aliases: ['modlog', 'history'],
  description: 'View mod history for a user',
  guildOnly: true,
  userPerms: [PermissionFlagsBits.ModerateMembers],
  data: new SlashCommandBuilder()
    .setName('modlogs')
    .setDescription('View mod history for a user')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption(o => o.setName('user').setDescription('User').setRequired(true)),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const guild = ctx.guild;
    const target = isSlash ? ctx.options.getUser('user') : (ctx.mentions.users.first() || { id: argsOrClient[0] });
    if (!client && !isSlash) client = arguments[2];

    const modCases = await Case.find({ guildId: guild.id, userId: target.id }).sort({ caseNumber: -1 }).limit(10);
    if (!modCases.length) return reply(ctx, isSlash, { embeds: [success('Clean Record', 'No moderation history found.')] });

    const embed = new EmbedBuilder()
      .setTitle(`📋 Mod History — ${target.tag || target.id}`)
      .setColor(0xEB459E)
      .setDescription(modCases.map(c => `**#${c.caseNumber}** \`${c.type}\` — ${c.reason} — <t:${Math.floor(c.createdAt / 1000)}:R>`).join('\n'))
      .setFooter({ text: `Showing latest ${modCases.length} cases` });

    return reply(ctx, isSlash, { embeds: [embed] });
  }
};

// ─── HIDE / SHOW CHANNEL ──────────────────────────────────────
const hide = {
  name: 'hide',
  description: 'Hide a channel from @everyone',
  guildOnly: true,
  userPerms: [PermissionFlagsBits.ManageChannels],
  data: new SlashCommandBuilder()
    .setName('hide')
    .setDescription('Hide a channel from @everyone')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
    .addChannelOption(o => o.setName('channel').setDescription('Channel to hide')),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const channel = (isSlash ? ctx.options.getChannel('channel') : null) || ctx.channel;
    if (!client && !isSlash) client = arguments[2];

    await channel.permissionOverwrites.edit(channel.guild.roles.everyone, { ViewChannel: false });
    return reply(ctx, isSlash, { embeds: [success('Channel Hidden', `${channel} is now hidden from @everyone.`)] });
  }
};

const show = {
  name: 'show',
  description: 'Show a channel to @everyone',
  guildOnly: true,
  userPerms: [PermissionFlagsBits.ManageChannels],
  data: new SlashCommandBuilder()
    .setName('show')
    .setDescription('Show a channel to @everyone')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
    .addChannelOption(o => o.setName('channel').setDescription('Channel to show')),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const channel = (isSlash ? ctx.options.getChannel('channel') : null) || ctx.channel;
    if (!client && !isSlash) client = arguments[2];

    await channel.permissionOverwrites.edit(channel.guild.roles.everyone, { ViewChannel: null });
    return reply(ctx, isSlash, { embeds: [success('Channel Visible', `${channel} is now visible to @everyone.`)] });
  }
};

// ─── REPLY HELPER ─────────────────────────────────────────────
const reply = (ctx, isSlash, payload) => {
  if (isSlash) {
    if (ctx.deferred) return ctx.editReply(payload);
    return ctx.reply(payload);
  }
  return ctx.reply(payload);
};

// ─── EXPORTS ──────────────────────────────────────────────────
// Each export must have both `data` (slash) and `name` (prefix)
module.exports = {
  ban, unban, kick, mute, unmute,
  warn, warnings, clearwarnings,
  softban, purge, slowmode, lock, unlock,
  nickname, role, cases, modhistory,
  hide, show,
};
