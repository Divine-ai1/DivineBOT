// ============================================================
//  ULTIMATE DISCORD BOT — index.js
//  500+ Commands | Moderation | Utility | Music | Tickets | Giveaways
// ============================================================

require('dotenv').config();
const { Client, GatewayIntentBits, Partials, Collection, ActivityType } = require('discord.js');
const fs = require('fs');
const path = require('path');
const logger = require('./utils/logger');
const { connectDatabase } = require('./utils/database');
const { handlePrefixCommand } = require('./handlers/prefixHandler');
const { handleSlashCommand } = require('./handlers/slashHandler');
const { handleButton, handleModal, handleSelectMenu } = require('./handlers/componentHandler');
const GiveawayManager = require('./utils/giveawayManager');
const TicketManager = require('./utils/ticketManager');

// ─── Client Setup ────────────────────────────────────────────
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildBans,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildPresences,
    GatewayIntentBits.GuildMessageReactions,
    GatewayIntentBits.GuildEmojisAndStickers,
    GatewayIntentBits.GuildScheduledEvents,
    GatewayIntentBits.DirectMessages,
    GatewayIntentBits.MessageContent,
  ],
  partials: [
    Partials.Message,
    Partials.Channel,
    Partials.Reaction,
    Partials.GuildMember,
    Partials.User,
  ],
  allowedMentions: { parse: ['users', 'roles'], repliedUser: true },
});

// ─── Collections ─────────────────────────────────────────────
client.commands        = new Collection(); // slash commands
client.prefixCommands  = new Collection(); // prefix commands
client.aliases         = new Collection(); // prefix aliases
client.cooldowns       = new Collection();
client.musicQueues     = new Collection(); // guild music queues
client.giveaways       = new GiveawayManager(client);
client.tickets         = new TicketManager(client);

// ─── Load Commands ────────────────────────────────────────────
const loadCommands = () => {
  const commandDirs = fs.readdirSync(path.join(__dirname, 'commands'));
  let slashCount = 0, prefixCount = 0;

  for (const dir of commandDirs) {
    const files = fs.readdirSync(path.join(__dirname, 'commands', dir))
      .filter(f => f.endsWith('.js'));

    for (const file of files) {
      const command = require(`./commands/${dir}/${file}`);

      // Register slash command
      if (command.data) {
        client.commands.set(command.data.name, command);
        slashCount++;
      }

      // Register prefix command
      if (command.name) {
        client.prefixCommands.set(command.name, command);
        prefixCount++;
        if (command.aliases) {
          command.aliases.forEach(alias => client.aliases.set(alias, command.name));
        }
      }
    }
  }

  logger.info(`✅ Loaded ${slashCount} slash commands & ${prefixCount} prefix commands`);
};

// ─── Load Events ─────────────────────────────────────────────
const loadEvents = () => {
  const eventFiles = fs.readdirSync(path.join(__dirname, 'events'))
    .filter(f => f.endsWith('.js'));

  for (const file of eventFiles) {
    const event = require(`./events/${file}`);
    if (event.once) {
      client.once(event.name, (...args) => event.execute(...args, client));
    } else {
      client.on(event.name, (...args) => event.execute(...args, client));
    }
  }

  logger.info(`✅ Loaded ${eventFiles.length} events`);
};

// ─── Main Interaction Handler ─────────────────────────────────
client.on('interactionCreate', async interaction => {
  try {
    if (interaction.isChatInputCommand())    return handleSlashCommand(interaction, client);
    if (interaction.isButton())              return handleButton(interaction, client);
    if (interaction.isModalSubmit())         return handleModal(interaction, client);
    if (interaction.isStringSelectMenu())    return handleSelectMenu(interaction, client);
    if (interaction.isContextMenuCommand())  return handleSlashCommand(interaction, client);
  } catch (err) {
    logger.error('Interaction error:', err);
  }
});

// ─── Prefix Message Handler ───────────────────────────────────
client.on('messageCreate', async message => {
  if (message.author.bot) return;
  handlePrefixCommand(message, client);
});

// ─── Ready ───────────────────────────────────────────────────
client.once('ready', async () => {
  logger.info(`🤖 Logged in as ${client.user.tag}`);
  logger.info(`📊 Serving ${client.guilds.cache.size} guilds`);

  // Rotating status
  const statuses = [
    { name: `${client.guilds.cache.size} servers`, type: ActivityType.Watching },
    { name: 'Use /help for commands', type: ActivityType.Playing },
    { name: 'music 🎵', type: ActivityType.Listening },
  ];
  let i = 0;
  setInterval(() => {
    client.user.setActivity(statuses[i % statuses.length]);
    i++;
  }, 15000);

  // Start giveaway and ticket schedulers
  client.giveaways.startScheduler();
});

// ─── Unhandled Errors ─────────────────────────────────────────
process.on('unhandledRejection', err => logger.error('Unhandled rejection:', err));
process.on('uncaughtException',  err => logger.error('Uncaught exception:', err));

// ─── Boot ─────────────────────────────────────────────────────
(async () => {
  await connectDatabase();
  loadCommands();
  loadEvents();
  await client.login(process.env.DISCORD_TOKEN);
})();

module.exports = client;
