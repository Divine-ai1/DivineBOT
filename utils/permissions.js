const { PermissionsBitField } = require('discord.js');

const Permissions = {
  // Moderation
  BAN:         [PermissionsBitField.Flags.BanMembers],
  KICK:        [PermissionsBitField.Flags.KickMembers],
  MUTE:        [PermissionsBitField.Flags.ModerateMembers],
  MANAGE_MSG:  [PermissionsBitField.Flags.ManageMessages],
  MANAGE_CHAN: [PermissionsBitField.Flags.ManageChannels],
  MANAGE_ROLES:[PermissionsBitField.Flags.ManageRoles],
  MANAGE_GUILD:[PermissionsBitField.Flags.ManageGuild],
  ADMIN:       [PermissionsBitField.Flags.Administrator],
  VIEW_AUDIT:  [PermissionsBitField.Flags.ViewAuditLog],
};

/**
 * Check if member has required permissions
 */
const hasPerms = (member, perms) =>
  member.permissions.has(perms);

/**
 * Check bot has required permissions in a channel
 */
const botHasPerms = (channel, perms) =>
  channel.guild.members.me.permissionsIn(channel).has(perms);

/**
 * Check role hierarchy (actor must be higher than target)
 */
const canModerate = (actor, target) => {
  if (target.id === target.guild.ownerId) return false;
  if (actor.id === actor.guild.ownerId) return true;
  return actor.roles.highest.position > target.roles.highest.position;
};

module.exports = { Permissions, hasPerms, botHasPerms, canModerate };
