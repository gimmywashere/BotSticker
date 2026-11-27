const fs = require('fs');
const path = require('path');

const OWNERS_FILE = path.join(__dirname, 'owners.json');

const cleanNumber = (n) => String(n || '').replace(/\D/g, '');

function loadSaved() {
  try {
    const list = JSON.parse(fs.readFileSync(OWNERS_FILE, 'utf8'));
    return Array.isArray(list) ? list.map(cleanNumber).filter(Boolean) : [];
  } catch {
    return [];
  }
}

const saved = loadSaved();
const OWNERS = [...new Set([
  ...saved,
  ...String(process.env.OWNER_NUMBERS || '').split(',').map(cleanNumber).filter(Boolean),
])];

function addOwner(number) {
  const n = cleanNumber(number);
  if (!n || saved.includes(n)) return;
  saved.push(n);
  if (!OWNERS.includes(n)) OWNERS.push(n);
  fs.writeFileSync(OWNERS_FILE, JSON.stringify(saved, null, 2));
}

function isOwner(senderId) {
  const normalized = cleanNumber(String(senderId || '').split('@')[0].split(':')[0]);
  return !!normalized && OWNERS.includes(normalized);
}

const AUTH_DIR = path.join(__dirname, '..', 'baileys_auth_info');

/** Real phone number behind a LID (WhatsApp hides the number), using the mapping saved by Baileys. */
function phoneFromLid(jid) {
  const s = String(jid || '');
  if (!s.endsWith('@lid')) return null;
  const lid = cleanNumber(s.split('@')[0].split(':')[0]);
  if (!lid) return null;
  try {
    return cleanNumber(JSON.parse(fs.readFileSync(path.join(AUTH_DIR, `lid-mapping-${lid}_reverse.json`), 'utf8')));
  } catch {
    return null;
  }
}

/**
 * Is the message from an owner? Check the sender, alternate JID (real number when
 * WhatsApp sends a LID), and, when needed, the session's LID-to-phone mapping.
 */
function isOwnerMessage(key, senderId) {
  const candidates = [senderId, key?.participantAlt, key?.remoteJidAlt, key?.senderPn, phoneFromLid(senderId)];
  return candidates.some((c) => c && isOwner(c));
}

module.exports = { OWNERS, isOwner, isOwnerMessage, addOwner };
