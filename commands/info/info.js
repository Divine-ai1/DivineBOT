// ============================================================
//  commands/info/info.js
//  Additional info commands: emojis, stickers, boosts, bans,
//  invites, voice stats, audit log, server icon, banner, etc.
// ============================================================

const {
  SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, ChannelType,
} = require('discord.js');
const { success, error, info, base, Colors } = require('../../utils/embeds');

const replyTo = (ctx, isSlash, payload) => {
  if (isSlash) {
    if (ctx.deferred) return ctx.editReply(payload);
    return ctx.reply(payload);
  }
  return ctx.reply(payload);
};

// ─── EMOJIS ───────────────────────────────────────────────────
const emojis = {
  name: 'emojis',
  aliases: ['emoji', 'serveremojis'],
  description: 'List server emojis',
  guildOnly: true,
  data: new SlashCommandBuilder().setName('emojis').setDescription('List server emojis'),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const guild = ctx.guild;
    const emojiList = guild.emojis.cache;

    if (!emojiList.size) return replyTo(ctx, isSlash, { embeds: [info('No Emojis', 'This server has no custom emojis.')] });

    const animated = emojiList.filter(e => e.animated);
    const staticE  = emojiList.filter(e => !e.animated);

    const embed = new EmbedBuilder()
      .setColor(Colors.INFO)
      .setTitle(`😀 ${guild.name} Emojis (${emojiList.size})`)
      .addFields(
        { name: `Static (${staticE.size})`, value: staticE.map(e => `${e}`).join(' ').slice(0, 1024) || 'None', inline: false },
        { name: `Animated (${animated.size})`, value: animated.map(e => `${e}`).join(' ').slice(0, 1024) || 'None', inline: false },
      );
    return replyTo(ctx, isSlash, { embeds: [embed] });
  }
};

// ─── BOOSTS ───────────────────────────────────────────────────
const boosts = {
  name: 'boosts',
  aliases: ['boosters', 'nitro'],
  description: 'View server boost info',
  guildOnly: true,
  data: new SlashCommandBuilder().setName('boosts').setDescription('View server boost information'),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const guild = ctx.guild;
    await guild.members.fetch();
    const boosters = guild.members.cache.filter(m => m.premiumSince);

    const embed = new EmbedBuilder()
      .setColor(0xFF73FA)
      .setTitle(`🚀 ${guild.name} Boosts`)
      .addFields(
        { name: '🔰 Boost Level', value: `Level ${guild.premiumTier}`, inline: true },
        { name: '⚡ Total Boosts', value: String(guild.premiumSubscriptionCount || 0), inline: true },
        { name: '👥 Boosters', value: String(boosters.size), inline: true },
        { name: '💎 Boosters List', value: boosters.size ? boosters.map(m => `<@${m.id}>`).join(', ').slice(0, 1024) : 'None', inline: false },
      );
    return replyTo(ctx, isSlash, { embeds: [embed] });
  }
};

// ─── BANS ─────────────────────────────────────────────────────
const bans = {
  name: 'bans',
  aliases: ['banlist', 'banned'],
  description: 'View the server ban list',
  guildOnly: true,
  userPerms: [PermissionFlagsBits.BanMembers],
  data: new SlashCommandBuilder().setName('bans').setDescription('View the server ban list').setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    if (isSlash) await ctx.deferReply({ ephemeral: true });

    const banList = await ctx.guild.bans.fetch();
    if (!banList.size) return replyTo(ctx, isSlash, { embeds: [info('No Bans', 'This server has no bans.')] });

    const pages = [];
    const items = [...banList.values()];
    for (let i = 0; i < items.length; i += 20) {
      pages.push(items.slice(i, i + 20));
    }

    const embed = new EmbedBuilder()
      .setColor(Colors.ERROR)
      .setTitle(`🔨 Ban List (${banList.size})`)
      .setDescription(pages[0].map(b => `**${b.user.tag}** — ${b.reason || 'No reason'}`).join('\n'))
      .setFooter({ text: `Page 1/${pages.length} | ${banList.size} total bans` });

    return replyTo(ctx, isSlash, { embeds: [embed] });
  }
};

// ─── SERVER ICON ──────────────────────────────────────────────
const servericon = {
  name: 'servericon',
  aliases: ['icon', 'guildicon'],
  description: 'Get the server icon',
  guildOnly: true,
  data: new SlashCommandBuilder().setName('servericon').setDescription('Get the server icon'),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const guild = ctx.guild;
    if (!guild.iconURL()) return replyTo(ctx, isSlash, { embeds: [error('No Icon', 'This server has no icon.')] });

    const embed = new EmbedBuilder()
      .setColor(Colors.PRIMARY)
      .setTitle(`🖼️ ${guild.name}'s Icon`)
      .setImage(guild.iconURL({ dynamic: true, size: 1024 }));

    return replyTo(ctx, isSlash, { embeds: [embed] });
  }
};

// ─── SERVER BANNER ────────────────────────────────────────────
const serverbanner = {
  name: 'serverbanner',
  aliases: ['banner', 'guildbanner'],
  description: 'Get the server banner',
  guildOnly: true,
  data: new SlashCommandBuilder().setName('serverbanner').setDescription('Get the server banner'),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const guild = ctx.guild;
    if (!guild.bannerURL()) return replyTo(ctx, isSlash, { embeds: [error('No Banner', 'This server has no banner.')] });

    const embed = new EmbedBuilder()
      .setColor(Colors.PRIMARY)
      .setTitle(`🖼️ ${guild.name}'s Banner`)
      .setImage(guild.bannerURL({ size: 2048 }));

    return replyTo(ctx, isSlash, { embeds: [embed] });
  }
};

// ─── VOICE STATS ──────────────────────────────────────────────
const voicestats = {
  name: 'voicestats',
  aliases: ['vc', 'voice'],
  description: 'View voice channel statistics',
  guildOnly: true,
  data: new SlashCommandBuilder().setName('voicestats').setDescription('View voice channel statistics'),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const voiceChannels = ctx.guild.channels.cache.filter(c => c.type === ChannelType.GuildVoice);
    const totalInVC = voiceChannels.reduce((acc, vc) => acc + vc.members.size, 0);

    const embed = new EmbedBuilder()
      .setColor(Colors.INFO)
      .setTitle('🔊 Voice Stats')
      .setDescription(
        voiceChannels.map(vc =>
          `**${vc.name}** — ${vc.members.size}/${vc.userLimit || '∞'} users${vc.members.size ? '\n  ' + vc.members.map(m => `• ${m.user.tag}`).join('\n  ') : ''}`
        ).join('\n\n') || 'No voice channels'
      )
      .setFooter({ text: `${totalInVC} total users in voice` });

    return replyTo(ctx, isSlash, { embeds: [embed] });
  }
};

// ─── INVITES ──────────────────────────────────────────────────
const invites = {
  name: 'invites',
  aliases: ['invitelist', 'serverinvites'],
  description: 'View server invites',
  guildOnly: true,
  userPerms: [PermissionFlagsBits.ManageGuild],
  data: new SlashCommandBuilder().setName('invites').setDescription('View server invites').setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const inviteList = await ctx.guild.invites.fetch();

    if (!inviteList.size) return replyTo(ctx, isSlash, { embeds: [info('No Invites', 'No active invites.')] });

    const sorted = [...inviteList.values()].sort((a, b) => b.uses - a.uses).slice(0, 15);
    const embed = new EmbedBuilder()
      .setColor(Colors.INFO)
      .setTitle(`🔗 Server Invites (${inviteList.size})`)
      .setDescription(sorted.map(i => `\`${i.code}\` — ${i.inviter?.tag || 'Unknown'} — **${i.uses}** uses — <#${i.channel?.id}>`).join('\n'));

    return replyTo(ctx, isSlash, { embeds: [embed] });
  }
};

// ─── AUDIT LOG ────────────────────────────────────────────────
const auditlog = {
  name: 'auditlog',
  aliases: ['audit', 'al'],
  description: 'View the recent audit log',
  guildOnly: true,
  userPerms: [PermissionFlagsBits.ViewAuditLog],
  data: new SlashCommandBuilder().setName('auditlog').setDescription('View recent audit log entries').setDefaultMemberPermissions(PermissionFlagsBits.ViewAuditLog),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    if (isSlash) await ctx.deferReply({ ephemeral: true });

    const entries = await ctx.guild.fetchAuditLogs({ limit: 10 });
    const embed = new EmbedBuilder()
      .setColor(Colors.MODLOG)
      .setTitle('📋 Recent Audit Log')
      .setDescription(
        entries.entries.map(e =>
          `**${e.action}** — ${e.executor?.tag || 'Unknown'} → ${e.target?.tag || e.target?.name || 'Unknown'} — <t:${Math.floor(e.createdTimestamp / 1000)}:R>`
        ).join('\n')
      );

    return replyTo(ctx, isSlash, { embeds: [embed] });
  }
};

// ─── ROLES LIST ───────────────────────────────────────────────
const roleslist = {
  name: 'roles',
  aliases: ['rolelist', 'serverroles'],
  description: 'List all server roles',
  guildOnly: true,
  data: new SlashCommandBuilder().setName('roles').setDescription('List all server roles'),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const roles = ctx.guild.roles.cache.filter(r => r.id !== ctx.guild.id).sort((a, b) => b.position - a.position);

    const embed = new EmbedBuilder()
      .setColor(Colors.INFO)
      .setTitle(`🎭 ${ctx.guild.name} Roles (${roles.size})`)
      .setDescription(roles.map(r => `${r} — ${r.members.size} members`).slice(0, 30).join('\n').slice(0, 4096) || 'No roles');

    return replyTo(ctx, isSlash, { embeds: [embed] });
  }
};

// ─── USER BANNER ──────────────────────────────────────────────
const userbanner = {
  name: 'userbanner',
  aliases: ['ub', 'profilebanner'],
  description: 'Get a user\'s banner',
  data: new SlashCommandBuilder()
    .setName('userbanner')
    .setDescription('Get a user\'s profile banner')
    .addUserOption(o => o.setName('user').setDescription('User (default: yourself)')),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const target = isSlash ? (ctx.options.getUser('user') || ctx.user) : (ctx.mentions.users.first() || ctx.author);
    await target.fetch(true).catch(() => {});

    if (!target.banner) return replyTo(ctx, isSlash, { embeds: [error('No Banner', `**${target.tag}** has no profile banner.`)] });

    const embed = new EmbedBuilder()
      .setColor(Colors.PRIMARY)
      .setTitle(`🖼️ ${target.tag}'s Banner`)
      .setImage(target.bannerURL({ size: 2048, dynamic: true }));

    return replyTo(ctx, isSlash, { embeds: [embed] });
  }
};

// ─── FIRST MESSAGE ────────────────────────────────────────────
const firstmessage = {
  name: 'firstmessage',
  aliases: ['first', 'oldestmsg'],
  description: 'Get the first message in a channel',
  guildOnly: true,
  data: new SlashCommandBuilder()
    .setName('firstmessage')
    .setDescription('Get the first message in a channel')
    .addChannelOption(o => o.setName('channel').setDescription('Channel (default: current)')),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const channel = (isSlash ? ctx.options.getChannel('channel') : null) || ctx.channel;

    const messages = await channel.messages.fetch({ limit: 1, after: '0' });
    const first = messages.first();
    if (!first) return replyTo(ctx, isSlash, { embeds: [error('Not Found', 'Could not find the first message.')] });

    const embed = new EmbedBuilder()
      .setColor(Colors.INFO)
      .setTitle('📜 First Message')
      .setDescription(first.content || '*[No text content]*')
      .setAuthor({ name: first.author.tag, iconURL: first.author.displayAvatarURL() })
      .addFields(
        { name: '📅 Sent', value: `<t:${Math.floor(first.createdTimestamp / 1000)}:F>`, inline: true },
        { name: '🔗 Link', value: `[Jump to message](${first.url})`, inline: true },
      );

    return replyTo(ctx, isSlash, { embeds: [embed] });
  }
};

// ─── STICKERS ─────────────────────────────────────────────────
const stickers = {
  name: 'stickers',
  aliases: ['sticker', 'serverstickers'],
  description: 'List server stickers',
  guildOnly: true,
  data: new SlashCommandBuilder().setName('stickers').setDescription('List server stickers'),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const stickList = ctx.guild.stickers.cache;

    if (!stickList.size) return replyTo(ctx, isSlash, { embeds: [info('No Stickers', 'This server has no custom stickers.')] });

    const embed = new EmbedBuilder()
      .setColor(Colors.INFO)
      .setTitle(`🎨 ${ctx.guild.name} Stickers (${stickList.size})`)
      .setDescription(stickList.map(s => `**${s.name}** — ${s.description || 'No description'}`).join('\n'));

    return replyTo(ctx, isSlash, { embeds: [embed] });
  }
};

module.exports = {
  emojis, boosts, bans, servericon, serverbanner,
  voicestats, invites, auditlog, roleslist,
  userbanner, firstmessage, stickers,
};
