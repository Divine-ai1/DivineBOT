// ============================================================
//  events/messageUpdate.js
//  Powers the !editsnipe command + AFK mention check
// ============================================================

const { _editSniped } = require('../commands/utility/utility');
const { User } = require('../models/index');
const { info } = require('../utils/embeds');

module.exports = {
  name: 'messageUpdate',
  async execute(oldMessage, newMessage) {
    if (oldMessage.author?.bot) return;
    if (oldMessage.content === newMessage.content) return;

    _editSniped.set(oldMessage.channel.id, {
      old: oldMessage.content,
      new: newMessage.content,
      author: oldMessage.author,
    });
  }
};
