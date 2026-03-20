// ============================================================
//  commands/config/config.js
//  Server configuration: setprefix, modlog, welcome, antilink,
//  antispam, autorole, djrole, suggestion, and more
// ============================================================

const {
  SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, ChannelType,
} = require('discord.js');
const { success, error, info, base, Colors } = require('../../utils/embeds');
const GuildConfig = require('../../models/GuildConfig');

// ─── Helper ───────────────────────────────────────────────────
const replyTo = (ctx, isSlash, payload) => {
  if (isSlash) {
    if (ctx.deferred) return ctx.editReply(payload);
    return ctx.reply(payload);
  }
  return ctx.reply(payload);
};

const getOrCreate = (guildId) =>
  GuildConfig.findOneAndUpdate({ guildId }, {}, { upsert: true, new: true, setDefaultsOnInsert: true });

// ─── SET PREFIX ───────────────────────────────────────────────
const setprefix = {
  name: 'setprefix',
  aliases: ['prefix', 'changeprefix'],
  description: 'Change the bot\'s prefix for this server',
  guildOnly: true,
  userPerms: [PermissionFlagsBits.ManageGuild],
  data: new SlashCommandBuilder()
    .setName('setprefix')
    .setDescription('Change the bot prefix for this server')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addStringOption(o => o.setName('prefix').setDescription('New prefix (1–5 characters)').setRequired(true).setMinLength(1).setMaxLength(5)),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const prefix = isSlash ? ctx.options.getString('prefix') : argsOrClient[0];
    if (!client && !isSlash) client = arguments[2];

    if (!prefix || prefix.length > 5)
      return replyTo(ctx, isSlash, { embeds: [error('Invalid Prefix', 'Prefix must be 1–5 characters.')] });
    if (/\s/.test(prefix))
      return replyTo(ctx, isSlash, { embeds: [error('Invalid Prefix', 'Prefix cannot contain spaces.')] });

    await GuildConfig.findOneAndUpdate(
      { guildId: ctx.guild.id },
      { prefix },
      { upsert: true }
    );

    return replyTo(ctx, isSlash, { embeds: [success('Prefix Updated', `Server prefix set to \`${prefix}\`\nExample: \`${prefix}help\``)] });
  }
};

// ─── SET MODLOG ───────────────────────────────────────────────
const setmodlog = {
  name: 'setmodlog',
  aliases: ['modlog', 'setmodlogchannel'],
  description: 'Set the moderation log channel',
  guildOnly: true,
  userPerms: [PermissionFlagsBits.ManageGuild],
  data: new SlashCommandBuilder()
    .setName('setmodlog')
    .setDescription('Set the moderation log channel')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addChannelOption(o => o.setName('channel').setDescription('Mod log channel').setRequired(true))
    .addStringOption(o => o.setName('action').setDescription('Action').addChoices(
      { name: 'Set', value: 'set' }, { name: 'Disable', value: 'disable' }
    )),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const channel = isSlash ? ctx.options.getChannel('channel') : ctx.mentions.channels.first();
    const action = isSlash ? (ctx.options.getString('action') || 'set') : 'set';
    if (!client && !isSlash) client = arguments[2];

    if (action === 'disable') {
      await GuildConfig.findOneAndUpdate({ guildId: ctx.guild.id }, { $unset: { modLogChannel: 1 } }, { upsert: true });
      return replyTo(ctx, isSlash, { embeds: [success('Mod Log Disabled', 'Mod log channel removed.')] });
    }

    if (!channel) return replyTo(ctx, isSlash, { embeds: [error('No Channel', 'Please specify a channel.')] });
    await GuildConfig.findOneAndUpdate({ guildId: ctx.guild.id }, { modLogChannel: channel.id }, { upsert: true });
    return replyTo(ctx, isSlash, { embeds: [success('Mod Log Set', `Moderation logs will be sent to ${channel}.`)] });
  }
};

// ─── SET WELCOME ──────────────────────────────────────────────
const setwelcome = {
  name: 'setwelcome',
  aliases: ['welcome', 'welcomechannel'],
  description: 'Configure the welcome message',
  guildOnly: true,
  userPerms: [PermissionFlagsBits.ManageGuild],
  data: new SlashCommandBuilder()
    .setName('setwelcome')
    .setDescription('Configure the welcome message')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addChannelOption(o => o.setName('channel').setDescription('Welcome channel').setRequired(true))
    .addStringOption(o => o.setName('message').setDescription('Welcome message. Use {user}, {server}, {count}').setRequired(true)),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const channel = isSlash ? ctx.options.getChannel('channel') : ctx.mentions.channels.first();
    const message = isSlash ? ctx.options.getString('message') : argsOrClient.slice(1).join(' ');
    if (!client && !isSlash) client = arguments[2];

    if (!channel || !message) return replyTo(ctx, isSlash, { embeds: [error('Missing Args', 'Provide a channel and message.')] });

    await GuildConfig.findOneAndUpdate({ guildId: ctx.guild.id }, { welcomeChannel: channel.id, joinMessage: message }, { upsert: true });

    const preview = message
      .replace('{user}', ctx.member?.toString() || '@user')
      .replace('{server}', ctx.guild.name)
      .replace('{count}', String(ctx.guild.memberCount));

    return replyTo(ctx, isSlash, { embeds: [success('Welcome Configured', `Welcome messages will be sent to ${channel}.\n\n**Preview:**\n${preview}`)] });
  }
};

// ─── AUTO ROLE ────────────────────────────────────────────────
const autorole = {
  name: 'autorole',
  aliases: ['joinrole', 'setautorole'],
  description: 'Set roles given to new members',
  guildOnly: true,
  userPerms: [PermissionFlagsBits.ManageRoles],
  data: new SlashCommandBuilder()
    .setName('autorole')
    .setDescription('Set roles given to new members automatically')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
    .addStringOption(o => o.setName('action').setDescription('Action').setRequired(true).addChoices(
      { name: 'Add role', value: 'add' }, { name: 'Remove role', value: 'remove' }, { name: 'List', value: 'list' }, { name: 'Clear', value: 'clear' }
    ))
    .addRoleOption(o => o.setName('role').setDescription('Role to add/remove')),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const action = isSlash ? ctx.options.getString('action') : argsOrClient[0];
    const role = isSlash ? ctx.options.getRole('role') : ctx.mentions.roles.first();
    if (!client && !isSlash) client = arguments[2];

    const config = await getOrCreate(ctx.guild.id);

    if (action === 'list') {
      const roles = config.autoRole.map(id => `<@&${id}>`).join(', ') || 'None';
      return replyTo(ctx, isSlash, { embeds: [info('Auto Roles', `Current auto roles: ${roles}`)] });
    }

    if (action === 'clear') {
      await GuildConfig.findOneAndUpdate({ guildId: ctx.guild.id }, { autoRole: [] });
      return replyTo(ctx, isSlash, { embeds: [success('Cleared', 'All auto roles removed.')] });
    }

    if (!role) return replyTo(ctx, isSlash, { embeds: [error('No Role', 'Please specify a role.')] });

    if (action === 'add') {
      if (config.autoRole.includes(role.id)) return replyTo(ctx, isSlash, { embeds: [error('Already Added', 'That role is already an auto role.')] });
      await GuildConfig.findOneAndUpdate({ guildId: ctx.guild.id }, { $push: { autoRole: role.id } });
      return replyTo(ctx, isSlash, { embeds: [success('Auto Role Added', `${role} will be given to new members.`)] });
    }

    if (action === 'remove') {
      await GuildConfig.findOneAndUpdate({ guildId: ctx.guild.id }, { $pull: { autoRole: role.id } });
      return replyTo(ctx, isSlash, { embeds: [success('Auto Role Removed', `${role} removed from auto roles.`)] });
    }
  }
};

// ─── ANTI LINK ────────────────────────────────────────────────
const antilink = {
  name: 'antilink',
  aliases: ['nolink', 'blocklinks'],
  description: 'Toggle anti-link protection',
  guildOnly: true,
  userPerms: [PermissionFlagsBits.ManageGuild],
  data: new SlashCommandBuilder()
    .setName('antilink')
    .setDescription('Toggle anti-link protection')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addBooleanOption(o => o.setName('enabled').setDescription('Enable or disable').setRequired(true)),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const enabled = isSlash ? ctx.options.getBoolean('enabled') : argsOrClient[0]?.toLowerCase() !== 'off';
    if (!client && !isSlash) client = arguments[2];

    await GuildConfig.findOneAndUpdate({ guildId: ctx.guild.id }, { antiLink: enabled }, { upsert: true });
    return replyTo(ctx, isSlash, { embeds: [success('Anti-Link Updated', `Anti-link is now **${enabled ? 'enabled' : 'disabled'}**.`)] });
  }
};

// ─── ANTI SPAM ────────────────────────────────────────────────
const antispam = {
  name: 'antispam',
  aliases: ['nospam', 'spamfilter'],
  description: 'Toggle anti-spam protection',
  guildOnly: true,
  userPerms: [PermissionFlagsBits.ManageGuild],
  data: new SlashCommandBuilder()
    .setName('antispam')
    .setDescription('Toggle anti-spam protection')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addBooleanOption(o => o.setName('enabled').setDescription('Enable or disable').setRequired(true)),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const enabled = isSlash ? ctx.options.getBoolean('enabled') : argsOrClient[0]?.toLowerCase() !== 'off';
    if (!client && !isSlash) client = arguments[2];

    await GuildConfig.findOneAndUpdate({ guildId: ctx.guild.id }, { antiSpam: enabled }, { upsert: true });
    return replyTo(ctx, isSlash, { embeds: [success('Anti-Spam Updated', `Anti-spam is now **${enabled ? 'enabled' : 'disabled'}**.`)] });
  }
};

// ─── DJ ROLE ──────────────────────────────────────────────────
const djrole = {
  name: 'djrole',
  aliases: ['setdj', 'musicrole'],
  description: 'Set the DJ role for music commands',
  guildOnly: true,
  userPerms: [PermissionFlagsBits.ManageGuild],
  data: new SlashCommandBuilder()
    .setName('djrole')
    .setDescription('Set the DJ role for music commands')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addRoleOption(o => o.setName('role').setDescription('DJ role (blank to disable)')),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const role = isSlash ? ctx.options.getRole('role') : ctx.mentions.roles.first();
    if (!client && !isSlash) client = arguments[2];

    await GuildConfig.findOneAndUpdate({ guildId: ctx.guild.id }, { djRole: role?.id || null }, { upsert: true });
    return replyTo(ctx, isSlash, { embeds: [success('DJ Role Updated', role ? `DJ role set to ${role}.` : 'DJ role disabled — everyone can use music commands.')] });
  }
};

// ─── SUGGESTION CHANNEL ───────────────────────────────────────
const setsuggestion = {
  name: 'setsuggestion',
  aliases: ['suggestionchannel'],
  description: 'Set the suggestions channel',
  guildOnly: true,
  userPerms: [PermissionFlagsBits.ManageGuild],
  data: new SlashCommandBuilder()
    .setName('setsuggestion')
    .setDescription('Set the suggestions channel')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addChannelOption(o => o.setName('channel').setDescription('Suggestions channel').setRequired(true)),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const channel = isSlash ? ctx.options.getChannel('channel') : ctx.mentions.channels.first();
    if (!client && !isSlash) client = arguments[2];

    if (!channel) return replyTo(ctx, isSlash, { embeds: [error('No Channel', 'Specify a channel.')] });
    await GuildConfig.findOneAndUpdate({ guildId: ctx.guild.id }, { suggestionChannel: channel.id }, { upsert: true });
    return replyTo(ctx, isSlash, { embeds: [success('Suggestion Channel Set', `Suggestions will be sent to ${channel}.`)] });
  }
};

// ─── SUGGEST ──────────────────────────────────────────────────
const suggest = {
  name: 'suggest',
  aliases: ['suggestion', 'idea'],
  description: 'Submit a suggestion',
  guildOnly: true,
  data: new SlashCommandBuilder()
    .setName('suggest')
    .setDescription('Submit a suggestion')
    .addStringOption(o => o.setName('suggestion').setDescription('Your suggestion').setRequired(true)),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const suggestion = isSlash ? ctx.options.getString('suggestion') : argsOrClient.join(' ');
    if (!client && !isSlash) client = arguments[2];

    const config = await GuildConfig.findOne({ guildId: ctx.guild.id });
    if (!config?.suggestionChannel) return replyTo(ctx, isSlash, { embeds: [error('Not Configured', 'Suggestion channel not set up.')] });

    const channel = ctx.guild.channels.cache.get(config.suggestionChannel);
    if (!channel) return replyTo(ctx, isSlash, { embeds: [error('Channel Not Found', 'Suggestion channel not found.')] });

    const embed = new EmbedBuilder()
      .setColor(Colors.PRIMARY)
      .setTitle('💡 New Suggestion')
      .setDescription(suggestion)
      .setAuthor({ name: isSlash ? ctx.user.tag : ctx.author.tag, iconURL: (isSlash ? ctx.user : ctx.author).displayAvatarURL() })
      .setTimestamp();

    const msg = await channel.send({ embeds: [embed] });
    await msg.react('👍');
    await msg.react('👎');

    return replyTo(ctx, isSlash, { embeds: [success('Suggestion Submitted', `Your suggestion has been posted in ${channel}!`)] });
  }
};

// ─── CONFIG VIEW ──────────────────────────────────────────────
const configview = {
  name: 'config',
  aliases: ['settings', 'serverconfig'],
  description: 'View server configuration',
  guildOnly: true,
  userPerms: [PermissionFlagsBits.ManageGuild],
  data: new SlashCommandBuilder()
    .setName('config')
    .setDescription('View server configuration')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const config = await GuildConfig.findOne({ guildId: ctx.guild.id });

    if (!config) return replyTo(ctx, isSlash, { embeds: [info('No Config', 'No configuration found. Set it up using the config commands.')] });

    const chan = (id) => id ? `<#${id}>` : '`Not set`';
    const role = (id) => id ? `<@&${id}>` : '`Not set`';
    const bool = (v) => v ? '✅ Enabled' : '❌ Disabled';

    const embed = new EmbedBuilder()
      .setColor(Colors.PRIMARY)
      .setTitle(`⚙️ ${ctx.guild.name} Configuration`)
      .addFields(
        { name: '📝 Prefix', value: `\`${config.prefix || '!'}\``, inline: true },
        { name: '📋 Mod Log', value: chan(config.modLogChannel), inline: true },
        { name: '👋 Welcome', value: chan(config.welcomeChannel), inline: true },
        { name: '🎫 Ticket Category', value: chan(config.ticketCategory), inline: true },
        { name: '🎫 Ticket Log', value: chan(config.ticketLogChannel), inline: true },
        { name: '🤖 Auto Roles', value: config.autoRole?.length ? config.autoRole.map(r => `<@&${r}>`).join(', ') : '`None`', inline: true },
        { name: '🔒 Anti-Link', value: bool(config.antiLink), inline: true },
        { name: '🚫 Anti-Spam', value: bool(config.antiSpam), inline: true },
        { name: '🎵 DJ Role', value: role(config.djRole), inline: true },
        { name: '💡 Suggestions', value: chan(config.suggestionChannel), inline: true },
      );

    return replyTo(ctx, isSlash, { embeds: [embed] });
  }
};

// ─── DISABLE / ENABLE COMMAND ─────────────────────────────────
const disablecmd = {
  name: 'disablecommand',
  aliases: ['disable', 'disablecmd'],
  description: 'Disable a command in this server',
  guildOnly: true,
  userPerms: [PermissionFlagsBits.ManageGuild],
  data: new SlashCommandBuilder()
    .setName('disablecommand')
    .setDescription('Disable or enable a command in this server')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addStringOption(o => o.setName('command').setDescription('Command name').setRequired(true))
    .addStringOption(o => o.setName('action').setDescription('Action').addChoices(
      { name: 'Disable', value: 'disable' }, { name: 'Enable', value: 'enable' }
    )),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const cmdName = isSlash ? ctx.options.getString('command') : argsOrClient[0];
    const action = isSlash ? (ctx.options.getString('action') || 'disable') : 'disable';
    if (!client && !isSlash) client = arguments[2];

    const exists = client?.commands?.has(cmdName) || client?.prefixCommands?.has(cmdName);
    if (!exists) return replyTo(ctx, isSlash, { embeds: [error('Not Found', `Command \`${cmdName}\` not found.`)] });

    if (action === 'disable') {
      await GuildConfig.findOneAndUpdate({ guildId: ctx.guild.id }, { $addToSet: { disabledCommands: cmdName } }, { upsert: true });
      return replyTo(ctx, isSlash, { embeds: [success('Command Disabled', `\`${cmdName}\` is now disabled in this server.`)] });
    } else {
      await GuildConfig.findOneAndUpdate({ guildId: ctx.guild.id }, { $pull: { disabledCommands: cmdName } });
      return replyTo(ctx, isSlash, { embeds: [success('Command Enabled', `\`${cmdName}\` is now enabled in this server.`)] });
    }
  }
};

module.exports = {
  setprefix, setmodlog, setwelcome, autorole,
  antilink, antispam, djrole, setsuggestion,
  suggest, configview, disablecmd,
};
