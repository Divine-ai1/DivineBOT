const GuildConfig = require('../models/GuildConfig');
const { error } = require('../utils/embeds');
const logger = require('../utils/logger');
const ms = require('ms');

const handlePrefixCommand = async (message, client) => {
  // Fetch per-guild prefix (fallback to env PREFIX)
  let prefix = process.env.PREFIX || '!';
  try {
    const config = await GuildConfig.findOne({ guildId: message.guild?.id });
    if (config?.prefix) prefix = config.prefix;
  } catch (_) {}

  if (!message.content.startsWith(prefix)) return;

  const args = message.content.slice(prefix.length).trim().split(/\s+/);
  const commandName = args.shift().toLowerCase();

  // Resolve alias → command name
  const resolvedName = client.aliases.get(commandName) || commandName;
  const command = client.prefixCommands.get(resolvedName);
  if (!command) return;

  // Owner-only guard
  if (command.ownerOnly && message.author.id !== process.env.BOT_OWNER_ID) {
    return message.reply({ embeds: [error('Access Denied', 'This command is restricted to the bot owner.')] });
  }

  // Guild-only guard
  if (command.guildOnly && !message.guild) {
    return message.reply({ embeds: [error('Server Only', 'This command can only be used in a server.')] });
  }

  // Permission guard
  if (command.userPerms && !message.member?.permissions.has(command.userPerms)) {
    return message.reply({ embeds: [error('Missing Permissions', `You need: \`${command.userPerms.join(', ')}\``)] });
  }

  // Cooldown
  if (!client.cooldowns.has(command.name)) client.cooldowns.set(command.name, new Map());
  const timestamps = client.cooldowns.get(command.name);
  const cooldownMs = (command.cooldown || 3) * 1000;
  if (timestamps.has(message.author.id)) {
    const remaining = timestamps.get(message.author.id) + cooldownMs - Date.now();
    if (remaining > 0) {
      return message.reply({ embeds: [error('Cooldown', `Wait **${ms(remaining)}** before using \`${command.name}\` again.`)] });
    }
  }
  timestamps.set(message.author.id, Date.now());
  setTimeout(() => timestamps.delete(message.author.id), cooldownMs);

  try {
    await command.execute(message, args, client);
  } catch (err) {
    logger.error(`Prefix command error [${command.name}]:`, err);
    message.reply({ embeds: [error('Error', `Something went wrong: \`${err.message}\``)] }).catch(() => {});
  }
};

module.exports = { handlePrefixCommand };
