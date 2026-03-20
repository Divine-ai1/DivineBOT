// ============================================================
//  events/messageDelete.js
//  Powers the !snipe command by storing deleted messages
// ============================================================

const { _sniped } = require('../commands/utility/utility');

module.exports = {
  name: 'messageDelete',
  execute(message) {
    if (message.author?.bot) return;
    if (message.content || message.attachments.size) {
      _sniped.set(message.channel.id, {
        content: message.content,
        author: message.author,
        timestamp: message.createdAt,
        attachments: message.attachments,
      });
    }
  }
};
