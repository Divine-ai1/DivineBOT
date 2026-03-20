const { error } = require('../utils/embeds');
const logger = require('../utils/logger');
const ms = require('ms');

const handleSlashCommand = async (interaction, client) => {
  const command = client.commands.get(interaction.commandName);
  if (!command) return;

  // Owner-only
  if (command.ownerOnly && interaction.user.id !== process.env.BOT_OWNER_ID) {
    return interaction.reply({ embeds: [error('Access Denied', 'This command is restricted to the bot owner.')], ephemeral: true });
  }

  // Permission guard
  if (command.userPerms && !interaction.member?.permissions.has(command.userPerms)) {
    return interaction.reply({ embeds: [error('Missing Permissions', `You need: \`${command.userPerms.join(', ')}\``)], ephemeral: true });
  }

  // Cooldown
  if (!client.cooldowns.has(command.data.name)) client.cooldowns.set(command.data.name, new Map());
  const timestamps = client.cooldowns.get(command.data.name);
  const cooldownMs = (command.cooldown || 3) * 1000;
  if (timestamps.has(interaction.user.id)) {
    const remaining = timestamps.get(interaction.user.id) + cooldownMs - Date.now();
    if (remaining > 0) {
      return interaction.reply({ embeds: [error('Cooldown', `Wait **${ms(remaining)}** before using this command.`)], ephemeral: true });
    }
  }
  timestamps.set(interaction.user.id, Date.now());
  setTimeout(() => timestamps.delete(interaction.user.id), cooldownMs);

  try {
    await command.execute(interaction, client);
  } catch (err) {
    logger.error(`Slash command error [${command.data.name}]:`, err);
    const reply = { embeds: [error('Error', `Something went wrong: \`${err.message}\``)], ephemeral: true };
    if (interaction.replied || interaction.deferred) {
      interaction.followUp(reply).catch(() => {});
    } else {
      interaction.reply(reply).catch(() => {});
    }
  }
};

module.exports = { handleSlashCommand };
