// ============================================================
//  commands/music/music.js
//  Full-featured music system using @discordjs/voice + play-dl
// ============================================================

const {
  SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle,
} = require('discord.js');
const {
  joinVoiceChannel, createAudioPlayer, createAudioResource,
  AudioPlayerStatus, VoiceConnectionStatus, getVoiceConnection, entersState,
} = require('@discordjs/voice');
const { music: musicEmbed, error, success, Colors } = require('../../utils/embeds');
const play = require('play-dl');
const ms = require('ms');

// ─── Queue Structure ──────────────────────────────────────────
class MusicQueue {
  constructor(guild, textChannel, voiceChannel) {
    this.guild        = guild;
    this.textChannel  = textChannel;
    this.voiceChannel = voiceChannel;
    this.connection   = null;
    this.player       = null;
    this.tracks       = [];       // array of track objects
    this.current      = null;
    this.loop         = 'none';   // 'none' | 'track' | 'queue'
    this.volume       = 100;
    this.paused       = false;
    this.filters      = [];
    this.nowPlayingMsg = null;
  }
}

// ─── Track Object ─────────────────────────────────────────────
const makeTrack = (info, requester) => ({
  title:     info.title,
  url:       info.url,
  duration:  info.durationRaw,
  durationMs:info.durationInSec * 1000,
  thumbnail: info.thumbnails?.[0]?.url,
  author:    info.channel?.name || 'Unknown',
  requester,
});

// ─── Helper: ensure user in voice ────────────────────────────
const ensureVoice = async (ctx, isSlash, client) => {
  const member = isSlash ? ctx.member : ctx.member;
  const vc = member.voice.channel;
  if (!vc) {
    await replyTo(ctx, isSlash, { embeds: [error('Not in Voice', 'You must be in a voice channel.')], ephemeral: true });
    return null;
  }
  return vc;
};

// ─── Helper: get or create queue ────────────────────────────
const getQueue = (client, guild) => client.musicQueues.get(guild.id);

const createQueue = (client, guild, textChannel, voiceChannel) => {
  const q = new MusicQueue(guild, textChannel, voiceChannel);
  client.musicQueues.set(guild.id, q);
  return q;
};

// ─── Play next track ─────────────────────────────────────────
const playNext = async (client, queue) => {
  if (!queue.tracks.length) {
    queue.current = null;
    queue.nowPlayingMsg?.delete().catch(() => {});
    return setTimeout(() => {
      const q = getQueue(client, queue.guild);
      if (q && !q.tracks.length) {
        q.connection?.destroy();
        client.musicQueues.delete(queue.guild.id);
      }
    }, 60000);
  }

  queue.current = queue.tracks.shift();

  try {
    const stream = await play.stream(queue.current.url, { quality: 2 });
    const resource = createAudioResource(stream.stream, {
      inputType: stream.type,
      inlineVolume: true,
    });
    resource.volume?.setVolume(queue.volume / 100);
    queue.player.play(resource);

    // Now-playing embed
    const npEmbed = musicEmbed(
      'Now Playing',
      `**[${queue.current.title}](${queue.current.url})**\n⏱ Duration: \`${queue.current.duration}\`\n👤 Requested by: ${queue.current.requester}`,
      queue.current.thumbnail
    ).addFields(
      { name: '🔁 Loop', value: queue.loop, inline: true },
      { name: '🔊 Volume', value: `${queue.volume}%`, inline: true },
      { name: '📋 Queue', value: `${queue.tracks.length} track(s)`, inline: true },
    );

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('music_pause').setEmoji('⏸').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('music_skip').setEmoji('⏭').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('music_stop').setEmoji('⏹').setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId('music_queue').setEmoji('📋').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('music_volume').setEmoji('🔊').setStyle(ButtonStyle.Secondary),
    );

    queue.nowPlayingMsg?.delete().catch(() => {});
    queue.nowPlayingMsg = await queue.textChannel.send({ embeds: [npEmbed], components: [row] }).catch(() => null);
  } catch (err) {
    queue.textChannel.send({ embeds: [error('Playback Error', err.message)] });
    playNext(client, queue);
  }
};

// ─── PLAY ─────────────────────────────────────────────────────
const playCmd = {
  name: 'play',
  aliases: ['p', 'music', 'song'],
  description: 'Play a song or playlist',
  guildOnly: true,
  cooldown: 3,
  data: new SlashCommandBuilder()
    .setName('play')
    .setDescription('Play a song or playlist')
    .addStringOption(o => o.setName('query').setDescription('Song name or YouTube/Spotify URL').setRequired(true)),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    if (!client && !isSlash) client = arguments[2];
    const query = isSlash ? ctx.options.getString('query') : argsOrClient.join(' ');

    if (isSlash) await ctx.deferReply();

    const vc = await ensureVoice(ctx, isSlash, client);
    if (!vc) return;

    let tracks = [];
    try {
      if (play.yt_validate(query) === 'playlist') {
        const playlist = await play.playlist_info(query, { incomplete: true });
        const videos = await playlist.all_videos();
        tracks = videos.map(v => makeTrack(v, isSlash ? ctx.user : ctx.author));
      } else {
        let info;
        if (play.yt_validate(query) === 'video') {
          [info] = await play.video_info(query).then(v => [v.video_details]);
        } else {
          const results = await play.search(query, { source: { youtube: 'video' }, limit: 1 });
          if (!results.length) return replyTo(ctx, isSlash, { embeds: [error('No Results', 'Could not find that song.')] });
          info = results[0];
        }
        tracks = [makeTrack(info, isSlash ? ctx.user : ctx.author)];
      }
    } catch (e) {
      return replyTo(ctx, isSlash, { embeds: [error('Playback Error', e.message)] });
    }

    let queue = getQueue(client, ctx.guild);

    if (!queue) {
      queue = createQueue(client, ctx.guild, ctx.channel, vc);
      queue.connection = joinVoiceChannel({
        channelId: vc.id,
        guildId: ctx.guild.id,
        adapterCreator: ctx.guild.voiceAdapterCreator,
      });

      queue.player = createAudioPlayer();
      queue.connection.subscribe(queue.player);

      queue.player.on(AudioPlayerStatus.Idle, () => {
        if (queue.loop === 'track' && queue.current) {
          queue.tracks.unshift(queue.current);
        } else if (queue.loop === 'queue' && queue.current) {
          queue.tracks.push(queue.current);
        }
        playNext(client, queue);
      });

      queue.player.on('error', err => {
        queue.textChannel.send({ embeds: [error('Player Error', err.message)] });
        playNext(client, queue);
      });

      queue.connection.on(VoiceConnectionStatus.Disconnected, async () => {
        try {
          await Promise.race([
            entersState(queue.connection, VoiceConnectionStatus.Signalling, 5000),
            entersState(queue.connection, VoiceConnectionStatus.Connecting, 5000),
          ]);
        } catch {
          queue.connection.destroy();
          client.musicQueues.delete(ctx.guild.id);
        }
      });
    }

    queue.tracks.push(...tracks);

    if (tracks.length === 1) {
      const embed = musicEmbed('Added to Queue', `**[${tracks[0].title}](${tracks[0].url})**\n⏱ ${tracks[0].duration}`, tracks[0].thumbnail)
        .addFields({ name: 'Position', value: String(queue.tracks.length + (queue.current ? 0 : -1) || 1), inline: true });
      replyTo(ctx, isSlash, { embeds: [embed] });
    } else {
      replyTo(ctx, isSlash, { embeds: [success('Playlist Added', `Added **${tracks.length}** tracks to the queue.`)] });
    }

    if (!queue.current) playNext(client, queue);
  }
};

// ─── SKIP ─────────────────────────────────────────────────────
const skip = {
  name: 'skip',
  aliases: ['s', 'next', 'fs'],
  description: 'Skip the current song',
  guildOnly: true,
  data: new SlashCommandBuilder()
    .setName('skip')
    .setDescription('Skip the current song')
    .addIntegerOption(o => o.setName('amount').setDescription('Number of songs to skip').setMinValue(1)),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    if (!client && !isSlash) client = arguments[2];
    const amount = isSlash ? (ctx.options.getInteger('amount') || 1) : parseInt(argsOrClient[0]) || 1;

    const queue = getQueue(client, ctx.guild);
    if (!queue?.current) return replyTo(ctx, isSlash, { embeds: [error('Nothing Playing', 'No music is currently playing.')] });

    if (amount > 1) queue.tracks.splice(0, amount - 1);
    queue.player.stop();
    return replyTo(ctx, isSlash, { embeds: [success('Skipped', `Skipped **${amount}** track(s).`)] });
  }
};

// ─── STOP ─────────────────────────────────────────────────────
const stop = {
  name: 'stop',
  aliases: ['dc', 'disconnect', 'leave'],
  description: 'Stop music and disconnect',
  guildOnly: true,
  data: new SlashCommandBuilder().setName('stop').setDescription('Stop music and disconnect'),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    if (!client && !isSlash) client = arguments[2];

    const queue = getQueue(client, ctx.guild);
    if (!queue) return replyTo(ctx, isSlash, { embeds: [error('Nothing Playing', 'No music is playing.')] });

    queue.tracks = [];
    queue.current = null;
    queue.player?.stop();
    queue.connection?.destroy();
    client.musicQueues.delete(ctx.guild.id);

    return replyTo(ctx, isSlash, { embeds: [success('Stopped', 'Music stopped and disconnected.')] });
  }
};

// ─── PAUSE ────────────────────────────────────────────────────
const pause = {
  name: 'pause',
  aliases: ['pa'],
  description: 'Pause the current song',
  guildOnly: true,
  data: new SlashCommandBuilder().setName('pause').setDescription('Pause the current song'),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    if (!client && !isSlash) client = arguments[2];
    const queue = getQueue(client, ctx.guild);
    if (!queue?.current) return replyTo(ctx, isSlash, { embeds: [error('Nothing Playing', 'No music is playing.')] });

    if (queue.paused) {
      queue.player.unpause();
      queue.paused = false;
      return replyTo(ctx, isSlash, { embeds: [success('Resumed', 'Music resumed.')] });
    } else {
      queue.player.pause();
      queue.paused = true;
      return replyTo(ctx, isSlash, { embeds: [success('Paused', 'Music paused.')] });
    }
  }
};

// ─── RESUME ───────────────────────────────────────────────────
const resume = {
  name: 'resume',
  aliases: ['r', 'unpause'],
  description: 'Resume the current song',
  guildOnly: true,
  data: new SlashCommandBuilder().setName('resume').setDescription('Resume the current song'),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    if (!client && !isSlash) client = arguments[2];
    const queue = getQueue(client, ctx.guild);
    if (!queue?.paused) return replyTo(ctx, isSlash, { embeds: [error('Not Paused', 'Music is not paused.')] });

    queue.player.unpause();
    queue.paused = false;
    return replyTo(ctx, isSlash, { embeds: [success('Resumed', 'Music resumed.')] });
  }
};

// ─── QUEUE ────────────────────────────────────────────────────
const queue = {
  name: 'queue',
  aliases: ['q', 'playlist', 'list'],
  description: 'View the music queue',
  guildOnly: true,
  data: new SlashCommandBuilder()
    .setName('queue')
    .setDescription('View the music queue')
    .addIntegerOption(o => o.setName('page').setDescription('Page number').setMinValue(1)),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    if (!client && !isSlash) client = arguments[2];
    const page = isSlash ? (ctx.options.getInteger('page') || 1) : parseInt(argsOrClient[0]) || 1;
    const q = getQueue(client, ctx.guild);

    if (!q?.current) return replyTo(ctx, isSlash, { embeds: [error('Empty Queue', 'Nothing is playing.')] });

    const perPage = 10;
    const pages = Math.ceil(q.tracks.length / perPage) || 1;
    const start = (page - 1) * perPage;
    const tracksSlice = q.tracks.slice(start, start + perPage);

    const totalDuration = q.tracks.reduce((acc, t) => acc + (t.durationMs || 0), 0);

    const embed = new EmbedBuilder()
      .setColor(Colors.MUSIC)
      .setTitle('🎵 Music Queue')
      .addFields({ name: '▶️ Now Playing', value: `**[${q.current.title}](${q.current.url})**\n⏱ ${q.current.duration} | 👤 ${q.current.requester}` })
      .setDescription(
        tracksSlice.length
          ? tracksSlice.map((t, i) => `**${start + i + 1}.** [${t.title}](${t.url}) — \`${t.duration}\` — ${t.requester}`).join('\n')
          : 'No more tracks in queue.'
      )
      .addFields(
        { name: '🔁 Loop', value: q.loop, inline: true },
        { name: '🔊 Volume', value: `${q.volume}%`, inline: true },
        { name: '📋 Total Tracks', value: String(q.tracks.length), inline: true },
      )
      .setFooter({ text: `Page ${page}/${pages} | Total duration: ${ms(totalDuration, { long: true })}` });

    return replyTo(ctx, isSlash, { embeds: [embed] });
  }
};

// ─── NOWPLAYING ───────────────────────────────────────────────
const nowplaying = {
  name: 'nowplaying',
  aliases: ['np', 'current', 'playing'],
  description: 'Show the currently playing song',
  guildOnly: true,
  data: new SlashCommandBuilder().setName('nowplaying').setDescription('Show the currently playing song'),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    if (!client && !isSlash) client = arguments[2];
    const q = getQueue(client, ctx.guild);

    if (!q?.current) return replyTo(ctx, isSlash, { embeds: [error('Nothing Playing', 'No song is currently playing.')] });

    const embed = musicEmbed(
      'Now Playing',
      `**[${q.current.title}](${q.current.url})**\n⏱ \`${q.current.duration}\`\n👤 ${q.current.requester}\n\n🔁 Loop: \`${q.loop}\` | 🔊 Volume: \`${q.volume}%\``,
      q.current.thumbnail
    );

    return replyTo(ctx, isSlash, { embeds: [embed] });
  }
};

// ─── VOLUME ───────────────────────────────────────────────────
const volume = {
  name: 'volume',
  aliases: ['vol', 'v'],
  description: 'Set the playback volume',
  guildOnly: true,
  data: new SlashCommandBuilder()
    .setName('volume')
    .setDescription('Set the playback volume')
    .addIntegerOption(o => o.setName('level').setDescription('Volume 1–200').setRequired(true).setMinValue(1).setMaxValue(200)),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    if (!client && !isSlash) client = arguments[2];
    const level = isSlash ? ctx.options.getInteger('level') : parseInt(argsOrClient[0]);
    const q = getQueue(client, ctx.guild);

    if (!q?.current) return replyTo(ctx, isSlash, { embeds: [error('Nothing Playing', 'No music is playing.')] });
    if (isNaN(level) || level < 1 || level > 200) return replyTo(ctx, isSlash, { embeds: [error('Invalid Volume', 'Volume must be 1–200.')] });

    q.volume = level;
    q.player?.state?.resource?.volume?.setVolume(level / 100);
    return replyTo(ctx, isSlash, { embeds: [success('Volume Set', `Volume set to **${level}%** ${'🔈🔉🔊'[Math.floor(level / 67)]}`)] });
  }
};

// ─── LOOP ─────────────────────────────────────────────────────
const loop = {
  name: 'loop',
  aliases: ['repeat', 'l'],
  description: 'Set loop mode',
  guildOnly: true,
  data: new SlashCommandBuilder()
    .setName('loop')
    .setDescription('Set loop mode')
    .addStringOption(o => o.setName('mode').setDescription('Loop mode').setRequired(true).addChoices(
      { name: 'Off', value: 'none' },
      { name: 'Track', value: 'track' },
      { name: 'Queue', value: 'queue' },
    )),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    if (!client && !isSlash) client = arguments[2];
    const mode = isSlash ? ctx.options.getString('mode') : (argsOrClient[0] || 'none');
    const q = getQueue(client, ctx.guild);

    if (!q) return replyTo(ctx, isSlash, { embeds: [error('Nothing Playing', 'No music is playing.')] });
    if (!['none', 'track', 'queue'].includes(mode)) return replyTo(ctx, isSlash, { embeds: [error('Invalid Mode', 'Use: none, track, queue')] });

    q.loop = mode;
    const icons = { none: '🔁', track: '🔂', queue: '🔁' };
    return replyTo(ctx, isSlash, { embeds: [success('Loop Updated', `${icons[mode]} Loop mode set to **${mode}**.`)] });
  }
};

// ─── SHUFFLE ──────────────────────────────────────────────────
const shuffle = {
  name: 'shuffle',
  aliases: ['mix', 'random'],
  description: 'Shuffle the queue',
  guildOnly: true,
  data: new SlashCommandBuilder().setName('shuffle').setDescription('Shuffle the queue'),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    if (!client && !isSlash) client = arguments[2];
    const q = getQueue(client, ctx.guild);

    if (!q?.tracks.length) return replyTo(ctx, isSlash, { embeds: [error('Empty Queue', 'The queue is empty.')] });

    for (let i = q.tracks.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [q.tracks[i], q.tracks[j]] = [q.tracks[j], q.tracks[i]];
    }

    return replyTo(ctx, isSlash, { embeds: [success('Queue Shuffled', `🔀 Shuffled **${q.tracks.length}** tracks.`)] });
  }
};

// ─── REMOVE TRACK ─────────────────────────────────────────────
const remove = {
  name: 'remove',
  aliases: ['rm', 'dequeue'],
  description: 'Remove a track from the queue',
  guildOnly: true,
  data: new SlashCommandBuilder()
    .setName('remove')
    .setDescription('Remove a track from the queue')
    .addIntegerOption(o => o.setName('position').setDescription('Track position in queue').setRequired(true).setMinValue(1)),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    if (!client && !isSlash) client = arguments[2];
    const pos = isSlash ? ctx.options.getInteger('position') : parseInt(argsOrClient[0]);
    const q = getQueue(client, ctx.guild);

    if (!q?.tracks.length) return replyTo(ctx, isSlash, { embeds: [error('Empty Queue', 'No tracks in queue.')] });
    if (pos > q.tracks.length) return replyTo(ctx, isSlash, { embeds: [error('Out of Range', `Queue only has ${q.tracks.length} tracks.`)] });

    const removed = q.tracks.splice(pos - 1, 1)[0];
    return replyTo(ctx, isSlash, { embeds: [success('Track Removed', `Removed **${removed.title}** from the queue.`)] });
  }
};

// ─── SEARCH ───────────────────────────────────────────────────
const search = {
  name: 'search',
  aliases: ['find', 'lookup'],
  description: 'Search for songs on YouTube',
  guildOnly: true,
  data: new SlashCommandBuilder()
    .setName('search')
    .setDescription('Search for songs on YouTube')
    .addStringOption(o => o.setName('query').setDescription('Search query').setRequired(true)),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    if (!client && !isSlash) client = arguments[2];
    const query = isSlash ? ctx.options.getString('query') : argsOrClient.join(' ');

    if (isSlash) await ctx.deferReply();

    const results = await play.search(query, { source: { youtube: 'video' }, limit: 5 });
    if (!results.length) return replyTo(ctx, isSlash, { embeds: [error('No Results', 'No songs found.')] });

    const embed = new EmbedBuilder()
      .setColor(Colors.MUSIC)
      .setTitle(`🔍 Search: ${query}`)
      .setDescription(results.map((r, i) => `**${i + 1}.** [${r.title}](${r.url}) — \`${r.durationRaw}\` — ${r.channel?.name}`).join('\n'))
      .setFooter({ text: 'Type the track number to play it.' });

    return replyTo(ctx, isSlash, { embeds: [embed] });
  }
};

// ─── JOIN / LEAVE ─────────────────────────────────────────────
const join = {
  name: 'join',
  aliases: ['connect'],
  description: 'Join your voice channel',
  guildOnly: true,
  data: new SlashCommandBuilder().setName('join').setDescription('Join your voice channel'),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    if (!client && !isSlash) client = arguments[2];
    const vc = await ensureVoice(ctx, isSlash, client);
    if (!vc) return;

    const conn = joinVoiceChannel({ channelId: vc.id, guildId: ctx.guild.id, adapterCreator: ctx.guild.voiceAdapterCreator });
    return replyTo(ctx, isSlash, { embeds: [success('Joined', `Joined **${vc.name}**.`)] });
  }
};

const leave = {
  name: 'leave',
  aliases: ['bye'],
  description: 'Leave the voice channel',
  guildOnly: true,
  data: new SlashCommandBuilder().setName('leave').setDescription('Leave the voice channel'),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    if (!client && !isSlash) client = arguments[2];
    const conn = getVoiceConnection(ctx.guild.id);
    if (!conn) return replyTo(ctx, isSlash, { embeds: [error('Not Connected', 'Not in a voice channel.')] });
    conn.destroy();
    client.musicQueues.delete(ctx.guild.id);
    return replyTo(ctx, isSlash, { embeds: [success('Left', 'Disconnected from voice.')] });
  }
};

// ─── CLEARQUEUE ───────────────────────────────────────────────
const clearqueue = {
  name: 'clearqueue',
  aliases: ['cq', 'emptyqueue'],
  description: 'Clear the music queue',
  guildOnly: true,
  data: new SlashCommandBuilder().setName('clearqueue').setDescription('Clear the music queue'),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    if (!client && !isSlash) client = arguments[2];
    const q = getQueue(client, ctx.guild);
    if (!q) return replyTo(ctx, isSlash, { embeds: [error('Nothing Playing', 'No music is playing.')] });
    const count = q.tracks.length;
    q.tracks = [];
    return replyTo(ctx, isSlash, { embeds: [success('Queue Cleared', `Removed **${count}** tracks from the queue.`)] });
  }
};

// ─── SKIPTO ───────────────────────────────────────────────────
const skipto = {
  name: 'skipto',
  aliases: ['jumpto', 'jump'],
  description: 'Jump to a specific track in the queue',
  guildOnly: true,
  data: new SlashCommandBuilder()
    .setName('skipto')
    .setDescription('Jump to a specific track')
    .addIntegerOption(o => o.setName('position').setDescription('Track position').setRequired(true).setMinValue(1)),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    if (!client && !isSlash) client = arguments[2];
    const pos = isSlash ? ctx.options.getInteger('position') : parseInt(argsOrClient[0]);
    const q = getQueue(client, ctx.guild);

    if (!q?.tracks.length) return replyTo(ctx, isSlash, { embeds: [error('Empty Queue', 'No tracks in queue.')] });
    if (pos > q.tracks.length) return replyTo(ctx, isSlash, { embeds: [error('Out of Range', `Queue only has ${q.tracks.length} tracks.`)] });

    q.tracks.splice(0, pos - 1);
    q.player.stop();
    return replyTo(ctx, isSlash, { embeds: [success('Jumping', `Jumping to track **#${pos}**.`)] });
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
  playCmd, skip, stop, pause, resume, queue,
  nowplaying, volume, loop, shuffle, remove,
  search, join, leave, clearqueue, skipto,
  MusicQueue, getQueue, playNext,
};
