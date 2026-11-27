const logger = require('../utils/logger');
const { getSetting, setSetting, allowGroup, removeGroup } = require('../config/settings');

const OPTIONS = {
  '#grupos': {
    key: 'groups',
    on: 'Done. The bot now works in groups.',
    off: 'Done. The bot no longer works in groups. You can still use it.',
    status: (on) => `The bot ${on ? 'works' : 'does not work'} in groups.`,
  },
  '#privado': {
    key: 'private',
    on: 'Done. The bot now works in private chats.',
    off: 'Done. The bot no longer works in private chats. You can still use it.',
    status: (on) => `The bot ${on ? 'works' : 'does not work'} in private chats.`,
  },
};

async function fetchGroups(sock) {
  const all = Object.values(await sock.groupFetchAllParticipating());
  return all
    .map((g) => ({ id: g.id, name: g.subject || 'No name' }))
    .sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }) || a.id.localeCompare(b.id));
}

async function listGroups(sock, reply) {
  const groups = await fetchGroups(sock);
  if (!groups.length) return reply('The bot is not in any group.');
  const allowed = getSetting('allowedGroups');
  const lines = groups.map((g, i) => `${i + 1}. ${g.name}${allowed.includes(g.id) ? ' ✅' : ''}`);
  let footer = allowed.length
    ? '✅ = the bot works there. Use "#permitir <number>" or "#quitar <number>".'
    : 'The bot works in every group. Use "#permitir <number>" to restrict it to selected groups.';
  if (getSetting('groups') === false) footer = 'The bot now does not work in any group. Use "#grupos on" to enable it.';
  return reply(`Groups where the bot is:\n${lines.join('\n')}\n\n${footer}`);
}

async function pickGroup(sock, reply, message, isGroup, arg, cmd) {
  if (!arg) {
    if (!isGroup) {
      await reply(`Enter the group number, for example "${cmd} 1". Use "#listagrupos" to view the list.`);
      return null;
    }
    const id = message.key.remoteJid;
    const found = (await fetchGroups(sock)).find((g) => g.id === id);
    return found || { id, name: 'this group' };
  }
  const n = Number(arg);
  const groups = await fetchGroups(sock);
  if (!Number.isInteger(n) || n < 1 || n > groups.length) {
    await reply('There is no group with that number. Use "#listagrupos" to view the list.');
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
    ? `Done. The bot now only works in "${group.name}". It will not work in other groups.`
    : `Done. The bot also works in "${group.name}".`);
}

async function remove(sock, reply, message, isGroup, arg) {
  const group = await pickGroup(sock, reply, message, isGroup, arg, '#quitar');
  if (!group) return;
  if (!removeGroup(group.id)) return reply(`"${group.name}" was not in the allowed groups.`);
  return reply(getSetting('allowedGroups').length
    ? `Done. The bot no longer works in "${group.name}".`
    : `Done. I removed "${group.name}". No groups are selected, so the bot works in every group.`);
}

const handler = async (message, sock, reply, isGroup, body) => {
  const [cmd, arg] = body.trim().toLowerCase().split(/\s+/);
  const groupCmd = { '#listagrupos': listGroups, '#permitir': permit, '#quitar': remove }[cmd];
  if (groupCmd) {
    try {
      return await groupCmd(sock, reply, message, isGroup, arg);
    } catch (e) {
      logger.error(`Error in ${cmd}: ${e?.stack || e}`);
      return reply('I could not view the bot groups. Try again.');
    }
  }
  const opt = OPTIONS[cmd];
  if (arg === 'on' || arg === 'off') {
    setSetting(opt.key, arg === 'on');
    return reply(opt[arg]);
  }
  return reply(`${opt.status(getSetting(opt.key) !== false)}\nUse "${cmd} on" or "${cmd} off".`);
};

module.exports = {
  command: '#grupos',
  aliases: ['#privado', '#listagrupos', '#permitir', '#quitar'],
  ownerOnly: true,
  handler,
};
