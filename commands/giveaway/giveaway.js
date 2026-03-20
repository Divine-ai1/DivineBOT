// ============================================================
//  commands/giveaway/giveaway.js
//  Full giveaway system with entry, reroll, and management
// ============================================================

const {
  SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits,
} = require('discord.js');
const { success, error, giveaway: giveawayEmbed, Colors } = require('../../utils/embeds');
const { Giveaway } = require('../../models/index');
const ms = require('ms');

// ─── GIVEAWAY START ───────────────────────────────────────────
const giveawayCreate = {
  name: 'gcreate',
  aliases: ['giveaway', 'gstart', 'giveway'],
  description: 'Start a giveaway',
  guildOnly: true,
  userPerms: [PermissionFlagsBits.ManageGuild],
  data: new SlashCommandBuilder()
    .setName('gcreate')
    .setDescription('Start a giveaway')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addStringOption(o => o.setName('prize').setDescription('What to give away').setRequired(true))
    .addStringOption(o => o.setName('duration').setDescription('Duration (e.g. 1h, 1d, 30m)').setRequired(true))
    .addIntegerOption(o => o.setName('winners').setDescription('Number of winners').setRequired(true).setMinValue(1).setMaxValue(20))
    .addChannelOption(o => o.setName('channel').setDescription('Channel for the giveaway'))
    .addRoleOption(o => o.setName('required_role').setDescription('Role required to enter'))
    .addIntegerOption(o => o.setName('min_level').setDescription('Minimum level required')),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    if (!client && !isSlash) client = arguments[2];
    if (!isSlash) return ctx.reply({ embeds: [error('Slash Only', 'Use `/gcreate` for this command.')] });

    const prize    = ctx.options.getString('prize');
    const duration = ms(ctx.options.getString('duration'));
    const winners  = ctx.options.getInteger('winners');
    const channel  = ctx.options.getChannel('channel') || ctx.channel;
    const role     = ctx.options.getRole('required_role');
    const minLevel = ctx.options.getInteger('min_level');

    if (!duration) return ctx.reply({ embeds: [error('Invalid Duration', 'Invalid duration format. Try: 1h, 30m, 1d')], ephemeral: true });
    if (duration > 30 * 24 * 60 * 60 * 1000) return ctx.reply({ embeds: [error('Too Long', 'Max duration is 30 days.')], ephemeral: true });

    const endsAt = new Date(Date.now() + duration);

    const embed = giveawayEmbed(prize, ctx.user.id, endsAt, winners);
    if (role) embed.addFields({ name: '🎭 Required Role', value: `${role}`, inline: true });
    if (minLevel) embed.addFields({ name: '⭐ Min Level', value: String(minLevel), inline: true });

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('giveaway_enter:pending') // updated with real ID after creation
        .setLabel('Enter (0)')
        .setEmoji('🎉')
        .setStyle(ButtonStyle.Success),
    );

    const msg = await channel.send({ embeds: [embed], components: [row] });

    const giveaway = await Giveaway.create({
      guildId: ctx.guild.id,
      channelId: channel.id,
      messageId: msg.id,
      prize,
      hostId: ctx.user.id,
      winnerCount: winners,
      endsAt,
      requirements: { minLevel, role: role?.id },
    });

    // Update button with real giveaway ID
    const updatedRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`giveaway_enter:${giveaway._id}`)
        .setLabel('Enter (0)')
        .setEmoji('🎉')
        .setStyle(ButtonStyle.Success),
    );
    await msg.edit({ components: [updatedRow] });

    return ctx.reply({ embeds: [success('Giveaway Started', `Giveaway for **${prize}** started in ${channel}!`)], ephemeral: true });
  }
};

// ─── GIVEAWAY END ─────────────────────────────────────────────
const gend = {
  name: 'gend',
  aliases: ['endgiveaway', 'stopgiveaway'],
  description: 'End a giveaway early',
  guildOnly: true,
  userPerms: [PermissionFlagsBits.ManageGuild],
  data: new SlashCommandBuilder()
    .setName('gend')
    .setDescription('End a giveaway early')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addStringOption(o => o.setName('message_id').setDescription('Giveaway message ID').setRequired(true)),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    if (!client && !isSlash) client = arguments[2];
    const msgId = isSlash ? ctx.options.getString('message_id') : argsOrClient[0];

    const giveaway = await Giveaway.findOne({ messageId: msgId, guildId: ctx.guild.id });
    if (!giveaway) return replyTo(ctx, isSlash, { embeds: [error('Not Found', 'Giveaway not found.')] });
    if (giveaway.ended) return replyTo(ctx, isSlash, { embeds: [error('Already Ended', 'This giveaway has already ended.')] });

    await client.giveaways.endGiveaway(giveaway._id.toString(), ctx.guild);
    return replyTo(ctx, isSlash, { embeds: [success('Giveaway Ended', 'The giveaway has been ended early.')] });
  }
};

// ─── REROLL ───────────────────────────────────────────────────
const greroll = {
  name: 'greroll',
  aliases: ['reroll', 'rerolll'],
  description: 'Reroll giveaway winners',
  guildOnly: true,
  userPerms: [PermissionFlagsBits.ManageGuild],
  data: new SlashCommandBuilder()
    .setName('greroll')
    .setDescription('Reroll giveaway winners')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addStringOption(o => o.setName('message_id').setDescription('Giveaway message ID').setRequired(true))
    .addIntegerOption(o => o.setName('winners').setDescription('Number of winners to pick').setMinValue(1)),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    if (!client && !isSlash) client = arguments[2];
    const msgId   = isSlash ? ctx.options.getString('message_id') : argsOrClient[0];
    const winCount= isSlash ? (ctx.options.getInteger('winners') || 1) : 1;

    const giveaway = await Giveaway.findOne({ messageId: msgId, guildId: ctx.guild.id, ended: true });
    if (!giveaway) return replyTo(ctx, isSlash, { embeds: [error('Not Found', 'Ended giveaway not found.')] });
    if (!giveaway.entries.length) return replyTo(ctx, isSlash, { embeds: [error('No Entries', 'No one entered this giveaway.')] });

    const newWinners = [];
    const pool = [...giveaway.entries];
    for (let i = 0; i < winCount && pool.length; i++) {
      const idx = Math.floor(Math.random() * pool.length);
      newWinners.push(pool.splice(idx, 1)[0]);
    }

    const channel = ctx.guild.channels.cache.get(giveaway.channelId);
    await channel?.send({
      embeds: [new EmbedBuilder()
        .setColor(Colors.GIVEAWAY)
        .setTitle('🎉 Giveaway Rerolled!')
        .setDescription(`New winner(s) for **${giveaway.prize}**:\n${newWinners.map(id => `<@${id}>`).join(', ')}\n\nCongratulations!`)]
    });

    return replyTo(ctx, isSlash, { embeds: [success('Rerolled', `New winners: ${newWinners.map(id => `<@${id}>`).join(', ')}`)] });
  }
};

// ─── LIST GIVEAWAYS ───────────────────────────────────────────
const glist = {
  name: 'glist',
  aliases: ['giveaways', 'activegiveaways'],
  description: 'List active giveaways',
  guildOnly: true,
  data: new SlashCommandBuilder().setName('glist').setDescription('List active giveaways'),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const active = await Giveaway.find({ guildId: ctx.guild.id, ended: false });

    if (!active.length) return replyTo(ctx, isSlash, { embeds: [info('No Active Giveaways', 'There are no active giveaways.')] });

    const embed = new EmbedBuilder()
      .setColor(Colors.GIVEAWAY)
      .setTitle('🎉 Active Giveaways')
      .setDescription(active.map(g =>
        `**${g.prize}** — <#${g.channelId}> — Ends <t:${Math.floor(g.endsAt / 1000)}:R> — ${g.entries.length} entries`
      ).join('\n'))
      .setFooter({ text: `${active.length} active giveaway(s)` });

    return replyTo(ctx, isSlash, { embeds: [embed] });
  }
};

// ─── GIVEAWAY INFO ────────────────────────────────────────────
const ginfo = {
  name: 'ginfo',
  aliases: ['giveawayinfo'],
  description: 'View giveaway information',
  guildOnly: true,
  data: new SlashCommandBuilder()
    .setName('ginfo')
    .setDescription('View giveaway information')
    .addStringOption(o => o.setName('message_id').setDescription('Giveaway message ID').setRequired(true)),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const msgId = isSlash ? ctx.options.getString('message_id') : argsOrClient[0];

    const g = await Giveaway.findOne({ messageId: msgId, guildId: ctx.guild.id });
    if (!g) return replyTo(ctx, isSlash, { embeds: [error('Not Found', 'Giveaway not found.')] });

    const embed = new EmbedBuilder()
      .setColor(Colors.GIVEAWAY)
      .setTitle(`🎉 Giveaway: ${g.prize}`)
      .addFields(
        { name: 'Status', value: g.ended ? '✅ Ended' : '🟢 Active', inline: true },
        { name: 'Entries', value: String(g.entries.length), inline: true },
        { name: 'Winners', value: String(g.winnerCount), inline: true },
        { name: 'Ends/Ended', value: `<t:${Math.floor(g.endsAt / 1000)}:R>`, inline: true },
        { name: 'Host', value: `<@${g.hostId}>`, inline: true },
        ...(g.winners.length ? [{ name: '🏆 Winners', value: g.winners.map(id => `<@${id}>`).join(', '), inline: false }] : []),
      );

    return replyTo(ctx, isSlash, { embeds: [embed] });
  }
};

const { info } = require('../../utils/embeds');
const replyTo = (ctx, isSlash, payload) => {
  if (isSlash) {
    if (ctx.deferred) return ctx.editReply(payload);
    return ctx.reply(payload);
  }
  return ctx.reply(payload);
};

module.exports = { giveawayCreate, gend, greroll, glist, ginfo };
