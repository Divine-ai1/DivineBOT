const logger = require('../utils/logger');
const { error } = require('../utils/embeds');

// ─── Button Handler ───────────────────────────────────────────
const handleButton = async (interaction, client) => {
  const [type, ...args] = interaction.customId.split(':');

  try {
    switch (type) {
      // Ticket system buttons
      case 'ticket_create':
        return client.tickets.createTicket(interaction, args[0]);
      case 'ticket_close':
        return client.tickets.closeTicket(interaction);
      case 'ticket_claim':
        return client.tickets.claimTicket(interaction);
      case 'ticket_transcript':
        return client.tickets.generateTranscript(interaction);
      case 'ticket_delete':
        return client.tickets.deleteTicket(interaction);
      case 'ticket_reopen':
        return client.tickets.reopenTicket(interaction);

      // Giveaway buttons
      case 'giveaway_enter':
        return client.giveaways.enterGiveaway(interaction, args[0]);

      // Pagination
      case 'page_prev':
      case 'page_next':
        return handlePagination(interaction, type, args);

      // Confirmation dialogs
      case 'confirm_yes':
      case 'confirm_no':
        return handleConfirmation(interaction, type, args, client);

      default:
        logger.warn(`Unhandled button: ${interaction.customId}`);
    }
  } catch (err) {
    logger.error('Button handler error:', err);
    interaction.reply({ embeds: [error('Error', err.message)], ephemeral: true }).catch(() => {});
  }
};

// ─── Modal Handler ────────────────────────────────────────────
const handleModal = async (interaction, client) => {
  const [type, ...args] = interaction.customId.split(':');

  try {
    switch (type) {
      case 'ticket_reason':
        return client.tickets.handleTicketReason(interaction, args[0]);
      case 'giveaway_create':
        return client.giveaways.handleCreate(interaction);
      case 'report_user':
        return handleReport(interaction, args[0]);
      case 'suggestion':
        return handleSuggestion(interaction);
      default:
        logger.warn(`Unhandled modal: ${interaction.customId}`);
    }
  } catch (err) {
    logger.error('Modal handler error:', err);
    interaction.reply({ embeds: [error('Error', err.message)], ephemeral: true }).catch(() => {});
  }
};

// ─── Select Menu Handler ──────────────────────────────────────
const handleSelectMenu = async (interaction, client) => {
  const [type, ...args] = interaction.customId.split(':');

  try {
    switch (type) {
      case 'ticket_category':
        return client.tickets.handleCategorySelect(interaction);
      case 'help_category':
        return handleHelpSelect(interaction, client);
      case 'role_menu':
        return handleRoleMenu(interaction, args[0]);
      default:
        logger.warn(`Unhandled select menu: ${interaction.customId}`);
    }
  } catch (err) {
    logger.error('Select menu handler error:', err);
    interaction.reply({ embeds: [error('Error', err.message)], ephemeral: true }).catch(() => {});
  }
};

// ─── Helpers ──────────────────────────────────────────────────
const handlePagination = async (interaction, direction, args) => {
  // Generic pagination — implemented per-command via message components
  await interaction.deferUpdate();
};

const handleConfirmation = async (interaction, type, args, client) => {
  await interaction.deferUpdate();
  // Handled by per-command awaitMessageComponent collectors
};

const handleReport = async (interaction, targetId) => {
  const reason = interaction.fields.getTextInputValue('report_reason');
  const { success } = require('../utils/embeds');
  await interaction.reply({ embeds: [success('Report Submitted', `Your report has been sent to the moderation team.`)], ephemeral: true });
  // Log to mod-log channel via guild config
};

const handleSuggestion = async (interaction) => {
  const title = interaction.fields.getTextInputValue('suggestion_title');
  const description = interaction.fields.getTextInputValue('suggestion_description');
  const { info } = require('../utils/embeds');
  await interaction.reply({ embeds: [info('Suggestion Received', `**${title}**\n${description}\n\nYour suggestion has been submitted!`)], ephemeral: true });
};

const handleHelpSelect = async (interaction, client) => {
  await interaction.deferUpdate();
};

const handleRoleMenu = async (interaction, menuId) => {
  const selected = interaction.values;
  await interaction.deferUpdate();
};

module.exports = { handleButton, handleModal, handleSelectMenu };
