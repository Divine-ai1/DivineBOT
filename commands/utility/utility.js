// ============================================================
//  commands/utility/utility.js
//  Utility commands: help, ping, serverinfo, userinfo, avatar,
//  poll, embed, announce, roleinfo, channelinfo, math, remind,
//  whois, permissions, inviteinfo, and 40+ more
// ============================================================

const {
  SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits,
  ActionRowBuilder, StringSelectMenuBuilder, ButtonBuilder, ButtonStyle,
  ChannelType, roleMention, userMention,
} = require('discord.js');
const { success, error, info, base, Colors } = require('../../utils/embeds');
const os = require('os');
const ms = require('ms');

// ─── HELP ─────────────────────────────────────────────────────
const help = {
  name: 'help',
  aliases: ['h', 'commands', 'cmds'],
  description: 'View all commands',
  data: new SlashCommandBuilder()
    .setName('help')
    .setDescription('View all commands')
    .addStringOption(o => o.setName('command').setDescription('Get help for a specific command')),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const cl = isSlash ? client : argsOrClient;
    const cmdName = isSlash ? ctx.options.getString('command') : argsOrClient?.[0];

    if (cmdName) {
      const cmd = cl.commands.get(cmdName) || cl.prefixCommands.get(cmdName);
      if (!cmd) return replyTo(ctx, isSlash, { embeds: [error('Not Found', `No command named \`${cmdName}\`.`)] });
      const embed = new EmbedBuilder()
        .setColor(Colors.PRIMARY)
        .setTitle(`📖 /${cmd.data?.name || cmd.name}`)
        .setDescription(cmd.data?.description || cmd.description || 'No description')
        .addFields(
          { name: 'Category', value: cmd.category || 'General', inline: true },
          { name: 'Cooldown', value: `${cmd.cooldown || 3}s`, inline: true },
          { name: 'Aliases', value: cmd.aliases?.join(', ') || 'None', inline: true },
        );
      return replyTo(ctx, isSlash, { embeds: [embed] });
    }

    const categories = {
      '🔨 Moderation': ['ban', 'kick', 'mute', 'warn', 'purge', 'lock', 'slowmode', 'role', 'nickname'],
      '🔧 Utility': ['help', 'ping', 'serverinfo', 'userinfo', 'avatar', 'poll', 'remind', 'math', 'translate'],
      '🎵 Music': ['play', 'pause', 'skip', 'queue', 'volume', 'nowplaying', 'stop', 'shuffle', 'loop'],
      '🎫 Tickets': ['ticket', 'close', 'claim', 'transcript', 'adduser', 'removeuser'],
      '🎉 Giveaways': ['giveaway', 'greroll', 'gend', 'glist'],
      '⚙️ Config': ['setprefix', 'setmodlog', 'setwelcome', 'antilink', 'antispam', 'autorole'],
      'ℹ️ Info': ['roleinfo', 'channelinfo', 'inviteinfo', 'permissions', 'botinfo', 'membercount'],
    };

    const embed = new EmbedBuilder()
      .setColor(Colors.PRIMARY)
      .setTitle('📚 UltimateBot Commands')
      .setDescription('Use `/help <command>` for detailed info on any command.\nPrefix commands also work with `!`')
      .setThumbnail(cl.user.displayAvatarURL());

    for (const [cat, cmds] of Object.entries(categories)) {
      embed.addFields({ name: cat, value: cmds.map(c => `\`${c}\``).join(' '), inline: false });
    }
    embed.setFooter({ text: `${cl.commands.size} slash + ${cl.prefixCommands.size} prefix commands` });

    return replyTo(ctx, isSlash, { embeds: [embed] });
  }
};

// ─── PING ─────────────────────────────────────────────────────
const ping = {
  name: 'ping',
  aliases: ['latency', 'pong'],
  description: 'Check bot latency',
  data: new SlashCommandBuilder().setName('ping').setDescription('Check bot latency'),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const cl = isSlash ? client : argsOrClient;
    const start = Date.now();
    const embed = info('🏓 Pong!', `**API Latency:** ${cl.ws.ping}ms\n**Roundtrip:** Calculating...`);

    const msg = isSlash
      ? await ctx.reply({ embeds: [embed], fetchReply: true })
      : await ctx.reply({ embeds: [embed] });

    const rt = Date.now() - start;
    embed.setDescription(`**API Latency:** ${cl.ws.ping}ms\n**Roundtrip:** ${rt}ms`);
    if (isSlash) await ctx.editReply({ embeds: [embed] });
    else await msg.edit({ embeds: [embed] });
  }
};

// ─── SERVERINFO ───────────────────────────────────────────────
const serverinfo = {
  name: 'serverinfo',
  aliases: ['si', 'guildinfo', 'server'],
  description: 'View server information',
  guildOnly: true,
  data: new SlashCommandBuilder().setName('serverinfo').setDescription('View server information'),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const guild = ctx.guild;
    await guild.fetch();

    const channels = guild.channels.cache;
    const textCount  = channels.filter(c => c.type === ChannelType.GuildText).size;
    const voiceCount = channels.filter(c => c.type === ChannelType.GuildVoice).size;
    const catCount   = channels.filter(c => c.type === ChannelType.GuildCategory).size;

    const verificationLevels = ['None', 'Low', 'Medium', 'High', 'Very High'];

    const embed = new EmbedBuilder()
      .setColor(Colors.PRIMARY)
      .setTitle(`📊 ${guild.name}`)
      .setThumbnail(guild.iconURL({ dynamic: true }))
      .setImage(guild.bannerURL({ size: 1024 }) || null)
      .addFields(
        { name: '👤 Owner', value: `<@${guild.ownerId}>`, inline: true },
        { name: '📅 Created', value: `<t:${Math.floor(guild.createdTimestamp / 1000)}:R>`, inline: true },
        { name: '🌍 Region', value: guild.preferredLocale || 'Unknown', inline: true },
        { name: '👥 Members', value: `${guild.memberCount} total`, inline: true },
        { name: '🤖 Bots', value: String(guild.members.cache.filter(m => m.user.bot).size), inline: true },
        { name: '🔰 Boost Level', value: `Level ${guild.premiumTier} (${guild.premiumSubscriptionCount} boosts)`, inline: true },
        { name: '📢 Channels', value: `📝 ${textCount} | 🔊 ${voiceCount} | 📁 ${catCount}`, inline: true },
        { name: '🎭 Roles', value: String(guild.roles.cache.size), inline: true },
        { name: '😀 Emojis', value: String(guild.emojis.cache.size), inline: true },
        { name: '🔒 Verification', value: verificationLevels[guild.verificationLevel] || 'Unknown', inline: true },
        { name: '📋 Description', value: guild.description || 'None', inline: false },
      )
      .setFooter({ text: `ID: ${guild.id}` });

    return replyTo(ctx, isSlash, { embeds: [embed] });
  }
};

// ─── USERINFO ─────────────────────────────────────────────────
const userinfo = {
  name: 'userinfo',
  aliases: ['ui', 'whois', 'memberinfo'],
  description: 'View user information',
  data: new SlashCommandBuilder()
    .setName('userinfo')
    .setDescription('View user information')
    .addUserOption(o => o.setName('user').setDescription('User (default: yourself)')),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const target = isSlash
      ? (ctx.options.getMember('user') || ctx.member)
      : (ctx.mentions.members.first() || ctx.member);

    const user = target.user || target;
    await user.fetch(true).catch(() => {});

    const roles = target.roles?.cache
      .filter(r => r.id !== ctx.guild.id)
      .sort((a, b) => b.position - a.position)
      .map(r => `${r}`)
      .slice(0, 10)
      .join(' ') || 'None';

    const embed = new EmbedBuilder()
      .setColor(target.displayHexColor || Colors.PRIMARY)
      .setTitle(`👤 ${user.tag}`)
      .setThumbnail(user.displayAvatarURL({ dynamic: true, size: 1024 }))
      .addFields(
        { name: '📛 Username', value: user.username, inline: true },
        { name: '🆔 ID', value: user.id, inline: true },
        { name: '🤖 Bot', value: user.bot ? 'Yes' : 'No', inline: true },
        { name: '📅 Account Created', value: `<t:${Math.floor(user.createdTimestamp / 1000)}:R>`, inline: true },
        { name: '📥 Joined Server', value: target.joinedTimestamp ? `<t:${Math.floor(target.joinedTimestamp / 1000)}:R>` : 'N/A', inline: true },
        { name: '🔰 Highest Role', value: target.roles?.highest?.toString() || 'None', inline: true },
        { name: `🎭 Roles [${target.roles?.cache.size - 1 || 0}]`, value: roles, inline: false },
      )
      .setFooter({ text: `Requested by ${isSlash ? ctx.user.tag : ctx.author.tag}` });

    if (user.banner) embed.setImage(user.bannerURL({ size: 1024 }));

    return replyTo(ctx, isSlash, { embeds: [embed] });
  }
};

// ─── AVATAR ───────────────────────────────────────────────────
const avatar = {
  name: 'avatar',
  aliases: ['av', 'pfp', 'icon'],
  description: 'View a user\'s avatar',
  data: new SlashCommandBuilder()
    .setName('avatar')
    .setDescription('View a user\'s avatar')
    .addUserOption(o => o.setName('user').setDescription('User (default: yourself)')),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const target = isSlash
      ? (ctx.options.getUser('user') || ctx.user)
      : (ctx.mentions.users.first() || ctx.author);

    const formats = ['png', 'jpg', 'webp', ...(target.avatar?.startsWith('a_') ? ['gif'] : [])];
    const embed = new EmbedBuilder()
      .setColor(Colors.PRIMARY)
      .setTitle(`🖼️ ${target.tag}'s Avatar`)
      .setImage(target.displayAvatarURL({ dynamic: true, size: 1024 }))
      .setDescription(formats.map(f => `[${f.toUpperCase()}](${target.displayAvatarURL({ format: f, size: 1024 })})`).join(' | '));

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setLabel('Open').setStyle(ButtonStyle.Link).setURL(target.displayAvatarURL({ dynamic: true, size: 1024 })),
    );

    return replyTo(ctx, isSlash, { embeds: [embed], components: [row] });
  }
};

// ─── POLL ─────────────────────────────────────────────────────
const poll = {
  name: 'poll',
  aliases: ['vote', 'survey'],
  description: 'Create a poll',
  guildOnly: true,
  data: new SlashCommandBuilder()
    .setName('poll')
    .setDescription('Create a poll')
    .addStringOption(o => o.setName('question').setDescription('Poll question').setRequired(true))
    .addStringOption(o => o.setName('options').setDescription('Options separated by | (max 9). Leave blank for yes/no'))
    .addIntegerOption(o => o.setName('duration').setDescription('Duration in minutes (optional)')),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const question = isSlash ? ctx.options.getString('question') : argsOrClient.slice(0, argsOrClient.indexOf('|') === -1 ? undefined : argsOrClient.indexOf('|')).join(' ');
    const optionStr = isSlash ? ctx.options.getString('options') : null;
    const duration = isSlash ? ctx.options.getInteger('duration') : null;

    const emojis = ['1️⃣','2️⃣','3️⃣','4️⃣','5️⃣','6️⃣','7️⃣','8️⃣','9️⃣'];
    let options = optionStr ? optionStr.split('|').map(s => s.trim()).slice(0, 9) : null;

    const embed = new EmbedBuilder()
      .setColor(Colors.PRIMARY)
      .setTitle(`📊 ${question}`)
      .setDescription(options ? options.map((o, i) => `${emojis[i]} ${o}`).join('\n') : '👍 Yes  |  👎 No')
      .setFooter({ text: `Poll by ${isSlash ? ctx.user.tag : ctx.author.tag}${duration ? ` • Ends in ${duration}m` : ''}` })
      .setTimestamp();

    const sent = await replyTo(ctx, isSlash, { embeds: [embed], fetchReply: true });
    const msg = isSlash ? await ctx.fetchReply() : sent;

    if (options) {
      for (let i = 0; i < options.length; i++) await msg.react(emojis[i]);
    } else {
      await msg.react('👍');
      await msg.react('👎');
    }
  }
};

// ─── REMIND ───────────────────────────────────────────────────
const remind = {
  name: 'remind',
  aliases: ['reminder', 'remindme', 'timer'],
  description: 'Set a reminder',
  data: new SlashCommandBuilder()
    .setName('remind')
    .setDescription('Set a reminder')
    .addStringOption(o => o.setName('time').setDescription('Time (e.g. 10m, 2h, 1d)').setRequired(true))
    .addStringOption(o => o.setName('message').setDescription('Reminder message').setRequired(true)),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const timeStr = isSlash ? ctx.options.getString('time') : argsOrClient[0];
    const message = isSlash ? ctx.options.getString('message') : argsOrClient.slice(1).join(' ');
    const user = isSlash ? ctx.user : ctx.author;

    const duration = ms(timeStr);
    if (!duration || duration > 30 * 24 * 60 * 60 * 1000)
      return replyTo(ctx, isSlash, { embeds: [error('Invalid Time', 'Time must be between 1s and 30d.')] });

    const endsAt = Date.now() + duration;
    await replyTo(ctx, isSlash, { embeds: [success('Reminder Set', `I'll remind you about **${message}** <t:${Math.floor(endsAt / 1000)}:R>.`)] });

    setTimeout(async () => {
      user.send({ embeds: [info('⏰ Reminder', `**${message}**\n\nSet <t:${Math.floor((endsAt - duration) / 1000)}:R>`)] }).catch(() => {
        ctx.channel?.send({ content: `${user}`, embeds: [info('⏰ Reminder', `**${message}**`)] }).catch(() => {});
      });
    }, duration);
  }
};

// ─── MATH ─────────────────────────────────────────────────────
const math = {
  name: 'math',
  aliases: ['calc', 'calculate', 'eval'],
  description: 'Calculate a math expression',
  data: new SlashCommandBuilder()
    .setName('math')
    .setDescription('Calculate a math expression')
    .addStringOption(o => o.setName('expression').setDescription('Math expression').setRequired(true)),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const expr = isSlash ? ctx.options.getString('expression') : argsOrClient.join(' ');

    // Safe math evaluation
    const safeExpr = expr.replace(/[^0-9+\-*/.^%()e\s]/g, '');
    let result;
    try {
      result = Function(`'use strict'; return (${safeExpr})`)();
      if (typeof result !== 'number' || !isFinite(result)) throw new Error('Invalid result');
    } catch {
      return replyTo(ctx, isSlash, { embeds: [error('Invalid Expression', 'Could not evaluate that expression.')] });
    }

    return replyTo(ctx, isSlash, { embeds: [new EmbedBuilder()
      .setColor(Colors.PRIMARY)
      .setTitle('🧮 Calculator')
      .addFields(
        { name: 'Expression', value: `\`${expr}\``, inline: true },
        { name: 'Result', value: `\`${result}\``, inline: true },
      )] });
  }
};

// ─── BOTINFO ──────────────────────────────────────────────────
const botinfo = {
  name: 'botinfo',
  aliases: ['bi', 'about', 'info'],
  description: 'View bot information',
  data: new SlashCommandBuilder().setName('botinfo').setDescription('View bot information'),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const cl = isSlash ? client : argsOrClient;
    const uptime = process.uptime();
    const d = Math.floor(uptime / 86400);
    const h = Math.floor((uptime % 86400) / 3600);
    const m = Math.floor((uptime % 3600) / 60);
    const s = Math.floor(uptime % 60);

    const embed = new EmbedBuilder()
      .setColor(Colors.PRIMARY)
      .setTitle(`🤖 ${cl.user.tag}`)
      .setThumbnail(cl.user.displayAvatarURL())
      .addFields(
        { name: '📊 Servers', value: String(cl.guilds.cache.size), inline: true },
        { name: '👥 Users', value: String(cl.users.cache.size), inline: true },
        { name: '📡 Channels', value: String(cl.channels.cache.size), inline: true },
        { name: '⏱️ Uptime', value: `${d}d ${h}h ${m}m ${s}s`, inline: true },
        { name: '🏓 Latency', value: `${cl.ws.ping}ms`, inline: true },
        { name: '💾 Memory', value: `${(process.memoryUsage().heapUsed / 1024 / 1024).toFixed(2)} MB`, inline: true },
        { name: '📦 discord.js', value: require('discord.js').version, inline: true },
        { name: '🟢 Node.js', value: process.version, inline: true },
        { name: '🖥️ Platform', value: `${os.type()} ${os.arch()}`, inline: true },
      )
      .setFooter({ text: `${cl.commands.size} slash + ${cl.prefixCommands.size} prefix commands` });

    return replyTo(ctx, isSlash, { embeds: [embed] });
  }
};

// ─── ROLEINFO ─────────────────────────────────────────────────
const roleinfo = {
  name: 'roleinfo',
  aliases: ['ri', 'role-info'],
  description: 'View role information',
  guildOnly: true,
  data: new SlashCommandBuilder()
    .setName('roleinfo')
    .setDescription('View role information')
    .addRoleOption(o => o.setName('role').setDescription('Role to inspect').setRequired(true)),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const roleObj = isSlash
      ? ctx.options.getRole('role')
      : (ctx.mentions.roles.first() || ctx.guild.roles.cache.get(argsOrClient[0]));

    if (!roleObj) return replyTo(ctx, isSlash, { embeds: [error('Not Found', 'Role not found.')] });

    const perms = roleObj.permissions.toArray().join(', ') || 'None';
    const embed = new EmbedBuilder()
      .setColor(roleObj.color || Colors.PRIMARY)
      .setTitle(`🎭 ${roleObj.name}`)
      .addFields(
        { name: '🆔 ID', value: roleObj.id, inline: true },
        { name: '🎨 Color', value: roleObj.hexColor, inline: true },
        { name: '📊 Position', value: String(roleObj.position), inline: true },
        { name: '👥 Members', value: String(roleObj.members.size), inline: true },
        { name: '📌 Mentionable', value: roleObj.mentionable ? 'Yes' : 'No', inline: true },
        { name: '🔱 Hoisted', value: roleObj.hoist ? 'Yes' : 'No', inline: true },
        { name: '📅 Created', value: `<t:${Math.floor(roleObj.createdTimestamp / 1000)}:R>`, inline: true },
        { name: '🔑 Managed', value: roleObj.managed ? 'Yes' : 'No', inline: true },
        { name: '📋 Permissions', value: perms.length > 1024 ? perms.substring(0, 1021) + '...' : perms, inline: false },
      );

    return replyTo(ctx, isSlash, { embeds: [embed] });
  }
};

// ─── CHANNELINFO ──────────────────────────────────────────────
const channelinfo = {
  name: 'channelinfo',
  aliases: ['ci', 'channel-info'],
  description: 'View channel information',
  guildOnly: true,
  data: new SlashCommandBuilder()
    .setName('channelinfo')
    .setDescription('View channel information')
    .addChannelOption(o => o.setName('channel').setDescription('Channel (default: current)')),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const ch = (isSlash ? ctx.options.getChannel('channel') : null) || ctx.channel;

    const types = { 0: 'Text', 2: 'Voice', 4: 'Category', 5: 'Announcement', 13: 'Stage', 15: 'Forum' };

    const embed = new EmbedBuilder()
      .setColor(Colors.INFO)
      .setTitle(`📢 #${ch.name}`)
      .addFields(
        { name: '🆔 ID', value: ch.id, inline: true },
        { name: '📁 Type', value: types[ch.type] || 'Unknown', inline: true },
        { name: '📂 Category', value: ch.parent?.name || 'None', inline: true },
        { name: '📅 Created', value: `<t:${Math.floor(ch.createdTimestamp / 1000)}:R>`, inline: true },
        { name: '💬 Topic', value: ch.topic || 'No topic', inline: false },
        ...(ch.rateLimitPerUser ? [{ name: '🐌 Slowmode', value: `${ch.rateLimitPerUser}s`, inline: true }] : []),
        ...(ch.nsfw !== undefined ? [{ name: '🔞 NSFW', value: ch.nsfw ? 'Yes' : 'No', inline: true }] : []),
      );

    return replyTo(ctx, isSlash, { embeds: [embed] });
  }
};

// ─── MEMBERCOUNT ──────────────────────────────────────────────
const membercount = {
  name: 'membercount',
  aliases: ['mc', 'members', 'population'],
  description: 'Show server member count',
  guildOnly: true,
  data: new SlashCommandBuilder().setName('membercount').setDescription('Show server member count'),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const guild = ctx.guild;
    const humans = guild.members.cache.filter(m => !m.user.bot).size;
    const bots   = guild.members.cache.filter(m => m.user.bot).size;

    const embed = new EmbedBuilder()
      .setColor(Colors.INFO)
      .setTitle(`👥 ${guild.name} — Member Count`)
      .addFields(
        { name: '📊 Total', value: String(guild.memberCount), inline: true },
        { name: '👤 Humans', value: String(humans), inline: true },
        { name: '🤖 Bots', value: String(bots), inline: true },
      );

    return replyTo(ctx, isSlash, { embeds: [embed] });
  }
};

// ─── INVITE ───────────────────────────────────────────────────
const invite = {
  name: 'invite',
  aliases: ['inv', 'invitebot'],
  description: 'Get the bot invite link',
  data: new SlashCommandBuilder().setName('invite').setDescription('Get the bot invite link'),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const cl = isSlash ? client : argsOrClient;
    const link = `https://discord.com/api/oauth2/authorize?client_id=${cl.user.id}&permissions=8&scope=bot%20applications.commands`;

    const embed = new EmbedBuilder()
      .setColor(Colors.PRIMARY)
      .setTitle('🔗 Invite UltimateBot')
      .setDescription(`[Click here to invite me!](${link})`);

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setLabel('Invite Bot').setStyle(ButtonStyle.Link).setURL(link)
    );

    return replyTo(ctx, isSlash, { embeds: [embed], components: [row] });
  }
};

// ─── TIMESTAMP ────────────────────────────────────────────────
const timestamp = {
  name: 'timestamp',
  aliases: ['time', 'ts', 'unix'],
  description: 'Generate Discord timestamps',
  data: new SlashCommandBuilder()
    .setName('timestamp')
    .setDescription('Generate Discord timestamps')
    .addStringOption(o => o.setName('date').setDescription('Date string (e.g. "tomorrow 3pm", "2025-12-25")').setRequired(true)),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const dateStr = isSlash ? ctx.options.getString('date') : argsOrClient.join(' ');
    const date = new Date(dateStr);

    if (isNaN(date.getTime()))
      return replyTo(ctx, isSlash, { embeds: [error('Invalid Date', 'Could not parse that date.')] });

    const unix = Math.floor(date.getTime() / 1000);
    const formats = [
      { name: 'Short Date', format: 'd', example: `<t:${unix}:d>` },
      { name: 'Long Date', format: 'D', example: `<t:${unix}:D>` },
      { name: 'Short Time', format: 't', example: `<t:${unix}:t>` },
      { name: 'Long Time', format: 'T', example: `<t:${unix}:T>` },
      { name: 'Short Date/Time', format: 'f', example: `<t:${unix}:f>` },
      { name: 'Long Date/Time', format: 'F', example: `<t:${unix}:F>` },
      { name: 'Relative', format: 'R', example: `<t:${unix}:R>` },
    ];

    const embed = new EmbedBuilder()
      .setColor(Colors.INFO)
      .setTitle('🕐 Timestamp Generator')
      .setDescription(formats.map(f => `**${f.name}:** ${f.example} — \`<t:${unix}:${f.format}>\``).join('\n'))
      .setFooter({ text: `UNIX: ${unix}` });

    return replyTo(ctx, isSlash, { embeds: [embed] });
  }
};

// ─── PERMISSIONS INFO ─────────────────────────────────────────
const permsinfo = {
  name: 'permissions',
  aliases: ['perms', 'checkperms'],
  description: 'Check permissions for a member',
  guildOnly: true,
  data: new SlashCommandBuilder()
    .setName('permissions')
    .setDescription('Check permissions for a member')
    .addUserOption(o => o.setName('user').setDescription('Member (default: yourself)'))
    .addChannelOption(o => o.setName('channel').setDescription('Channel to check in')),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const target = isSlash ? (ctx.options.getMember('user') || ctx.member) : (ctx.mentions.members.first() || ctx.member);
    const channel = (isSlash ? ctx.options.getChannel('channel') : null) || ctx.channel;

    const perms = target.permissionsIn(channel).toArray();
    const admin = perms.includes('Administrator');

    const embed = new EmbedBuilder()
      .setColor(Colors.PRIMARY)
      .setTitle(`🔑 ${target.user.tag}'s Permissions in #${channel.name}`)
      .setDescription(admin ? '✅ **Administrator** (all permissions)' : perms.map(p => `✅ \`${p}\``).join('\n') || 'No permissions')
      .setFooter({ text: `${perms.length} permissions` });

    return replyTo(ctx, isSlash, { embeds: [embed] });
  }
};

// ─── COLOR ────────────────────────────────────────────────────
const color = {
  name: 'color',
  aliases: ['colour', 'hex'],
  description: 'View a color',
  data: new SlashCommandBuilder()
    .setName('color')
    .setDescription('View a color preview')
    .addStringOption(o => o.setName('hex').setDescription('Hex color (e.g. #FF5733)').setRequired(true)),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const hex = (isSlash ? ctx.options.getString('hex') : argsOrClient[0])?.replace('#', '');

    if (!/^[0-9A-Fa-f]{6}$/.test(hex))
      return replyTo(ctx, isSlash, { embeds: [error('Invalid Hex', 'Provide a valid 6-digit hex code.')] });

    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);

    const embed = new EmbedBuilder()
      .setColor(parseInt(hex, 16))
      .setTitle(`🎨 #${hex.toUpperCase()}`)
      .setThumbnail(`https://singlecolorimage.com/get/${hex}/200x200`)
      .addFields(
        { name: 'HEX', value: `#${hex.toUpperCase()}`, inline: true },
        { name: 'RGB', value: `rgb(${r}, ${g}, ${b})`, inline: true },
        { name: 'Integer', value: String(parseInt(hex, 16)), inline: true },
      );

    return replyTo(ctx, isSlash, { embeds: [embed] });
  }
};

// ─── UPTIME ───────────────────────────────────────────────────
const uptime = {
  name: 'uptime',
  aliases: ['online', 'status'],
  description: 'Check bot uptime',
  data: new SlashCommandBuilder().setName('uptime').setDescription('Check bot uptime'),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const ut = process.uptime();
    const d = Math.floor(ut / 86400), h = Math.floor((ut % 86400) / 3600),
      m = Math.floor((ut % 3600) / 60), s = Math.floor(ut % 60);

    return replyTo(ctx, isSlash, { embeds: [info('⏱️ Uptime', `**${d}d ${h}h ${m}m ${s}s**\nOnline since <t:${Math.floor((Date.now() - ut * 1000) / 1000)}:R>`)] });
  }
};

// ─── SNIPE ────────────────────────────────────────────────────
const _sniped = new Map();
const snipe = {
  name: 'snipe',
  aliases: ['s', 'snipe'],
  description: 'Retrieve the last deleted message',
  guildOnly: true,
  data: new SlashCommandBuilder().setName('snipe').setDescription('Retrieve the last deleted message'),

  _store(channelId, msg) { _sniped.set(channelId, { content: msg.content, author: msg.author, timestamp: msg.createdAt }); },

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const sniped = _sniped.get(ctx.channel.id);
    if (!sniped) return replyTo(ctx, isSlash, { embeds: [error('Nothing to snipe', 'No recently deleted messages found.')] });

    const embed = new EmbedBuilder()
      .setColor(Colors.NEUTRAL)
      .setAuthor({ name: sniped.author.tag, iconURL: sniped.author.displayAvatarURL() })
      .setDescription(sniped.content || '*[No text content]*')
      .setFooter({ text: `Sent at ${sniped.timestamp.toLocaleTimeString()}` });

    return replyTo(ctx, isSlash, { embeds: [embed] });
  }
};

// ─── EDITSNIPE ────────────────────────────────────────────────
const _editSniped = new Map();
const editsnipe = {
  name: 'editsnipe',
  aliases: ['esnipe', 'es'],
  description: 'Retrieve the last edited message',
  guildOnly: true,
  data: new SlashCommandBuilder().setName('editsnipe').setDescription('Retrieve the last edited message'),

  _store(channelId, oldMsg, newMsg) {
    _editSniped.set(channelId, { old: oldMsg.content, new: newMsg.content, author: oldMsg.author });
  },

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const sniped = _editSniped.get(ctx.channel.id);
    if (!sniped) return replyTo(ctx, isSlash, { embeds: [error('Nothing', 'No recent edits found.')] });

    const embed = new EmbedBuilder()
      .setColor(Colors.INFO)
      .setAuthor({ name: sniped.author.tag, iconURL: sniped.author.displayAvatarURL() })
      .addFields(
        { name: 'Before', value: sniped.old || '*[empty]*', inline: false },
        { name: 'After', value: sniped.new || '*[empty]*', inline: false },
      );

    return replyTo(ctx, isSlash, { embeds: [embed] });
  }
};

// ─── EMBED BUILDER ────────────────────────────────────────────
const embedcmd = {
  name: 'embed',
  aliases: ['say', 'announce'],
  description: 'Create a custom embed',
  guildOnly: true,
  userPerms: [PermissionFlagsBits.ManageMessages],
  data: new SlashCommandBuilder()
    .setName('embed')
    .setDescription('Create a custom embed')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addStringOption(o => o.setName('title').setDescription('Embed title').setRequired(true))
    .addStringOption(o => o.setName('description').setDescription('Embed description').setRequired(true))
    .addStringOption(o => o.setName('color').setDescription('Hex color (e.g. #5865F2)'))
    .addChannelOption(o => o.setName('channel').setDescription('Channel to send to'))
    .addStringOption(o => o.setName('footer').setDescription('Footer text'))
    .addStringOption(o => o.setName('image').setDescription('Image URL'))
    .addStringOption(o => o.setName('thumbnail').setDescription('Thumbnail URL')),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    if (!isSlash) return replyTo(ctx, false, { embeds: [error('Slash Only', 'Use `/embed` for this command.')] });

    const title = ctx.options.getString('title');
    const description = ctx.options.getString('description');
    const colorHex = ctx.options.getString('color')?.replace('#', '') || '5865F2';
    const channel = ctx.options.getChannel('channel') || ctx.channel;
    const footer = ctx.options.getString('footer');
    const image = ctx.options.getString('image');
    const thumbnail = ctx.options.getString('thumbnail');

    const embed = new EmbedBuilder()
      .setTitle(title)
      .setDescription(description)
      .setColor(parseInt(colorHex, 16) || Colors.PRIMARY);

    if (footer) embed.setFooter({ text: footer });
    if (image) embed.setImage(image);
    if (thumbnail) embed.setThumbnail(thumbnail);

    await channel.send({ embeds: [embed] });
    if (channel.id !== ctx.channel.id) await ctx.reply({ embeds: [success('Embed Sent', `Embed sent to ${channel}.`)], ephemeral: true });
    else await ctx.reply({ embeds: [success('Done', 'Embed sent!')], ephemeral: true });
  }
};

// ─── AFK ──────────────────────────────────────────────────────
const afk = {
  name: 'afk',
  aliases: ['away'],
  description: 'Set your AFK status',
  data: new SlashCommandBuilder()
    .setName('afk')
    .setDescription('Set your AFK status')
    .addStringOption(o => o.setName('reason').setDescription('AFK reason (blank to remove)')),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const user = isSlash ? ctx.user : ctx.author;
    const reason = isSlash ? (ctx.options.getString('reason') || 'AFK') : argsOrClient.join(' ') || 'AFK';
    const { User } = require('../../models/index');

    await User.findOneAndUpdate(
      { userId: user.id, guildId: ctx.guild.id },
      { $set: { afk: reason } },
      { upsert: true }
    );

    return replyTo(ctx, isSlash, { embeds: [success('AFK Set', `You are now AFK: **${reason}**`)] });
  }
};

// ─── REPLY HELPER ─────────────────────────────────────────────
const replyTo = (ctx, isSlash, payload) => {
  if (isSlash) {
    if (ctx.deferred) return ctx.editReply(payload);
    return ctx.reply(payload);
  }
  return ctx.reply(payload);
};

module.exports = {
  help, ping, serverinfo, userinfo, avatar, poll, remind, math,
  botinfo, roleinfo, channelinfo, membercount, invite,
  timestamp, permsinfo, color, uptime, snipe, editsnipe,
  embedcmd, afk,
  // Export snipe stores for event listeners
  _sniped, _editSniped,
};
