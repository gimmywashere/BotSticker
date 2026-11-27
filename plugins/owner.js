const logger = require('../utils/logger');
const { getSetting, setSetting, allowGroup, removeGroup } = require('../config/settings');

const OPTIONS = {
  '#groups': {
    key: 'groups',
    on: 'Done. The bot now works in groups.',
    off: 'Done. The bot no longer works in groups. You can still use it.',
    status: (on) => `The bot ${on ? 'works' : 'does not work'} in groups.`,
  },
  '#private': {
    key: 'private',
    on: 'Done. The bot now works in private chats.',
    off: 'Done. The bot no longer works in private chats. You can still use it.',
    status: (on) => `The bot ${on ? 'works' : 'does not work'} in private chats.`,
  },
};

const OPTION_ALIASES = {
  '#grupos': '#groups',
  '#privado': '#private',
};

async function fetchGroups(sock) {
  const all = Object.values(await sock.groupFetchAllParticipating());
  return all
    .map((g) => ({ id: g.id, name: g.subject || 'Unnamed' }))
    .sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }) || a.id.localeCompare(b.id));
}

async function listGroups(sock, reply) {
  const groups = await fetchGroups(sock);
  if (!groups.length) return reply('The bot is not in any group.');
  const allowed = getSetting('allowedGroups');
  const lines = groups.map((g, i) => `${i + 1}. ${g.name}${allowed.includes(g.id) ? ' ✅' : ''}`);
  let footer = allowed.length
    ? '✅ = the bot works there. Use "#allow <number>" or "#remove <number>".'
    : 'The bot works in all groups. Use "#allow <number>" to restrict it to selected groups.';
  if (getSetting('groups') === false) footer = 'The bot does not work in any group now. Use "#groups on" to enable it.';
  return reply(`Groups the bot is in:\n${lines.join('\n')}\n\n${footer}`);
}

async function pickGroup(sock, reply, message, isGroup, arg, cmd) {
  if (!arg) {
    if (!isGroup) {
      await reply(`Enter the group number, for example "${cmd} 1". Use "#listgroups" to see the list.`);
      return null;
    }
    const id = message.key.remoteJid;
    const found = (await fetchGroups(sock)).find((g) => g.id === id);
    return found || { id, name: 'this group' };
  }
  const n = Number(arg);
  const groups = await fetchGroups(sock);
  if (!Number.isInteger(n) || n < 1 || n > groups.length) {
    await reply('No group has that number. Use "#listgroups" to see the list.');
    return null;
  }
  return groups[n - 1];
}

async function permit(sock, reply, message, isGroup, arg) {
  const group = await pickGroup(sock, reply, message, isGroup, arg, '#permitir');
  if (!group) return;
  const first = !getSetting('allowedGroups').length;
  if (!allowGroup(group.id)) return reply(`"${group.name}" was already allowed.`);
  return reply(first
    ? `Done. The bot now works only in "${group.name}". It will not work in other groups.`
    : `Done. The bot also works in "${group.name}".`);
}

async function remove(sock, reply, message, isGroup, arg) {
  const group = await pickGroup(sock, reply, message, isGroup, arg, '#quitar');
  if (!group) return;
  if (!removeGroup(group.id)) return reply(`"${group.name}" was not in the allowed groups.`);
  return reply(getSetting('allowedGroups').length
    ? `Done. The bot no longer works in "${group.name}".`
    : `Done. Removed "${group.name}". No groups are selected, so the bot works in all groups.`);
}

const handler = async (message, sock, reply, isGroup, body) => {
  const [cmd, arg] = body.trim().toLowerCase().split(/\s+/);
  const englishCmd = OPTION_ALIASES[cmd] || cmd;
  const groupCmd = {
    '#listgroups': listGroups,
    '#allow': permit,
    '#remove': remove,
    '#listagrupos': listGroups,
    '#permitir': permit,
    '#quitar': remove,
  }[englishCmd];
  if (groupCmd) {
    try {
      return await groupCmd(sock, reply, message, isGroup, arg);
    } catch (e) {
      logger.error(`Error in ${cmd}: ${e?.stack || e}`);
      return reply('Could not view the bot groups. Try again.');
    }
  }
  const opt = OPTIONS[englishCmd];
  if (!opt) return;
  if (arg === 'on' || arg === 'off') {
    setSetting(opt.key, arg === 'on');
    return reply(opt[arg]);
  }
  return reply(`${opt.status(getSetting(opt.key) !== false)}\nUse "${englishCmd} on" or "${englishCmd} off".`);
};

module.exports = {
  command: '#groups',
  aliases: ['#private', '#listgroups', '#allow', '#remove', '#grupos', '#privado', '#listagrupos', '#permitir', '#quitar'],
  ownerOnly: true,
  handler,
};
