'use strict';

const fs = require('fs');
const path = require('path');
const pino = require('pino');
const qrcode = require('qrcode-terminal');
const logger = require('./utils/logger');
const { getMessageContent } = require('./utils/common');
const { checkRateLimit, rateLimitMessage, HEAVY_COMMANDS, STICKER_COMMANDS } = require('./utils/rateLimit');
const { isOwner, isOwnerMessage, addOwner, OWNERS } = require('./config/owner');
const { isChatAllowed } = require('./config/settings');
const { findLink } = require('./utils/linkMedia');
const { installSoundStickerSupport } = require('./utils/soundSticker');
const { installSendLimiter } = require('./utils/sendLimiter');
const { installGroupCache, cachedGroupMetadata } = require('./utils/groupCache');
const { startTempCleaner } = require('./utils/tempCleaner');
const { installFluentFfmpegQueue, runWithPriority } = require('./utils/ffmpegQueue');
installFluentFfmpegQueue();

const commands = new Map();
for (const name of ['stickers', 'toimg', 'tomp4', 'namesticker', 'recortar', 'owner']) {
  const plugin = require(`./plugins/${name}`);
  for (const c of [plugin.command, ...(plugin.aliases || [])]) commands.set(c, plugin);
}

const AUTH_DIR = path.join(__dirname, 'baileys_auth_info');
const QR_FILE = path.join(__dirname, 'qr.txt');
let pairingNumber = (process.env.PAIRING_NUMBER || '').replace(/\D/g, '');
let pairingAsked = !!pairingNumber;
let sessionReset = false;

function confirmWithEnter(rl) {
  return new Promise((resolve) => {
    const done = (ok) => {
      rl.off('line', onLine);
      rl.off('SIGINT', onCancel);
      resolve(ok);
    };
    const onLine = () => done(true);
    const onCancel = () => {
      rl.setPrompt('');
      rl.write(null, { ctrl: true, name: 'u' });
      done(false);
    };
    rl.on('line', onLine);
    rl.on('SIGINT', onCancel);
    rl.setPrompt('Press Enter to confirm or Ctrl + C to type it again. ');
    rl.prompt();
  });
}

function askPairingNumber() {
  if (!process.stdin.isTTY) return Promise.resolve('');
  const readline = require('readline');
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const question = (q) => new Promise((resolve) => rl.question(q, (a) => resolve(String(a || '').trim())));
  const askMode = async () => {
    console.log('\nHow do you want to link the bot?');
    console.log('1. With a code');
    console.log('2. With a QR');
    const mode = await question('Enter 1 or 2: ');
    if (mode === '1' || mode === '2') return mode;
    console.log('Invalid option.');
    return askMode();
  };
  const askNumber = async () => {
    console.log('\nEnter the bot WhatsApp number together, without spaces, including the country code.');
    console.log('Example: 50212345678 or +50212345678.');
    const num = (await question('Number: ')).replace(/\D/g, '');
    if (num.length >= 8 && num.length <= 15) return confirmNumber(num);
    console.log('Invalid number. Enter it together with the country code, for example 50212345678 or +50212345678.');
    return askNumber();
  };
  const confirmNumber = async (num) => {
    console.log(`\nAre you sure +${num} is the number you want to link?`);
    console.log('If it is wrong, the code will not work and you will need to close the bot and start again.');
    return (await confirmWithEnter(rl)) ? num : askNumber();
  };
  return askMode()
    .then((mode) => (mode === '1' ? askNumber() : ''))
    .finally(() => rl.close());
}

function askOwnerNumber() {
  if (!process.stdin.isTTY || OWNERS.length) return Promise.resolve();
  const readline = require('readline');
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  console.log('\nEnter your personal number together, without spaces, including the country code.');
  console.log('Example: 50212345678 or +50212345678.');
  const ask = () => new Promise((resolve) => {
    rl.question('Owner number: ', (answer) => {
      const num = String(answer || '').replace(/\D/g, '');
      if (!num) return resolve(ask());
      if (num.length < 8 || num.length > 15) {
        console.log('Invalid number. Enter it together with the country code, for example 50212345678 or +50212345678.');
        return resolve(ask());
      }
      resolve(confirm(num));
    });
  });
  const confirm = async (num) => {
    console.log(`\nAre you sure +${num} is your WhatsApp number?`);
    console.log('If it is not your number, the bot will not recognize you as the owner and you will have to wait between commands like everyone else.');
    console.log('Also, the person who has that number will be able to use the bot without limits.');
    if (!(await confirmWithEnter(rl))) return ask();
    try {
      addOwner(num);
      console.log(`Owner saved: ${num}`);
    } catch (e) {
      console.log(`Could not save owner: ${e.message}`);
    }
  };
  return ask().finally(() => rl.close());
}

let sock = null;
let connectionInProgress = false;
let reconnectTimer = null;
let reconnectAttempts = 0;
let pairingRequested = false;

const sentIds = new Set();
function rememberSent(id) {
  if (!id) return;
  sentIds.add(id);
  if (sentIds.size > 500) sentIds.delete(sentIds.values().next().value);
}

function trackSentMessages(s) {
  const sendMessage = s.sendMessage.bind(s);
  s.sendMessage = async (jid, content, options) => {
    const sent = await sendMessage(jid, content, options);
    rememberSent(sent?.key?.id);
    return sent;
  };
  const relayMessage = s.relayMessage.bind(s);
  s.relayMessage = async (jid, msg, options) => {
    rememberSent(options?.messageId);
    const id = await relayMessage(jid, msg, options);
    rememberSent(id);
    return id;
  };
}

async function handleMessage(message) {
  if (!message?.message) return;
  const fromMe = !!message.key.fromMe;
  if (fromMe && sentIds.has(message.key.id)) return;
  const chatId = message.key.remoteJid;
  if (!chatId || chatId === 'status@broadcast' || chatId.endsWith('@newsletter')) return;

  const body = getMessageContent(message);
  if (!body) return;
  const cmd = body.split(/\s+/, 1)[0].toLowerCase();
  const plugin = commands.get(cmd);
  if (!plugin) return;

  const isGroup = chatId.endsWith('@g.us');
  const senderId = (message.key.participant || chatId).replace(/:\d+@/, '@');
  const owner = fromMe || isOwnerMessage(message.key, senderId);
  if (!owner && (plugin.ownerOnly || !isChatAllowed(isGroup, chatId))) return;

  const reply = async (txt) => {
    try {
      return await sock.sendMessage(chatId, { text: txt }, { quoted: message });
    } catch (err) {
      logger.error(`Reply error: ${err.message}`);
    }
  };

  const limit = checkRateLimit(senderId, {
    chatId,
    isGroup,
    heavy: HEAVY_COMMANDS.has(cmd) || (STICKER_COMMANDS.has(cmd) && !!findLink(body)),
    sticker: STICKER_COMMANDS.has(cmd),
    exempt: owner,
  });
  if (limit.limited) {
    if (limit.notify) await reply(rateLimitMessage(limit));
    return;
  }

  try {
    const run = () => plugin.handler(message, sock, reply, isGroup, body);
    await (owner ? runWithPriority(run) : run());
  } catch (e) {
    logger.error(`Error running ${cmd}: ${e?.stack || e}`);
  }
}

async function handleMessagesUpsert({ messages, type }) {
  if (type === 'append' || type === 'prepend') return;
  for (const message of messages || []) {
    try {
      await handleMessage(message);
    } catch (e) {
      logger.error(`Error processing message: ${e.message}`);
    }
  }
}

function scheduleReconnect() {
  if (reconnectTimer) return;
  const delay = Math.min(5000 * (2 ** reconnectAttempts), 5 * 60 * 1000);
  reconnectAttempts++;
  logger.info(`New connection attempt in ${Math.round(delay / 1000)} seconds.`);
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    connectToWhatsApp();
  }, delay);
}

async function connectToWhatsApp() {
  if (connectionInProgress) return;
  connectionInProgress = true;

  try {
    const {
      default: makeWASocket,
      useMultiFileAuthState,
      DisconnectReason,
      fetchLatestBaileysVersion,
      makeCacheableSignalKeyStore,
      Browsers,
      proto,
    } = await import('@whiskeysockets/baileys');
    installSoundStickerSupport(proto, logger);

    const baileysLogger = pino({ level: 'silent' });
    let { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
    if (!state.creds.registered && !sessionReset) {
      sessionReset = true;
      fs.rmSync(AUTH_DIR, { recursive: true, force: true });
      ({ state, saveCreds } = await useMultiFileAuthState(AUTH_DIR));
    }
    if (!state.creds.registered && !pairingAsked) {
      pairingAsked = true;
      pairingNumber = await askPairingNumber();
      await askOwnerNumber();
    }
    const { version } = await fetchLatestBaileysVersion();

    const currentSock = makeWASocket({
      version,
      browser: Browsers.ubuntu('Chrome'),
      logger: baileysLogger,
      auth: {
        creds: state.creds,
        keys: makeCacheableSignalKeyStore(state.keys, baileysLogger),
      },
      connectTimeoutMs: 60000,
      defaultQueryTimeoutMs: 0,
      keepAliveIntervalMs: 10000,
      markOnlineOnConnect: false,
      syncFullHistory: false,
      getMessage: async () => undefined,
      cachedGroupMetadata,
    });
    installSendLimiter(currentSock);
    trackSentMessages(currentSock);
    installGroupCache(currentSock);
    sock = currentSock;

    currentSock.ev.on('creds.update', saveCreds);

    if (!state.creds.registered && !pairingRequested) {
      if (pairingNumber) {
        pairingRequested = true;
        setTimeout(async () => {
          try {
            const code = (await currentSock.requestPairingCode(pairingNumber)).match(/.{1,4}/g).join('-');
            console.log(`\nPairing code: ${code}`);
            console.log('In WhatsApp: Linked devices > Link a device > Link with phone number.');
            console.log(`If WhatsApp says the code is invalid, verify that the number +${pairingNumber} is written correctly.`);
            const startCmd = process.platform === 'win32' ? 'abre iniciar.bat' : 'escribe: bash start.sh';
            console.log(`If it is wrong, close the bot with Ctrl+C and restart it to enter it again (${startCmd}).`);
            logger.info(`PAIRING CODE: ${code}`);
          } catch (e) {
            pairingRequested = false;
            logger.error(`Could not request the pairing code: ${e.message}`);
          }
        }, 3000);
      }
    }

    currentSock.ev.on('connection.update', ({ connection, lastDisconnect, qr }) => {
      if (qr && !pairingNumber) {
        qrcode.generate(qr, { small: true });
        try { fs.writeFileSync(QR_FILE, qr); } catch {}
        logger.info('New QR ready to scan (qr.txt).');
      }

      if (connection === 'close') {
        if (currentSock !== sock) return;
        const error = lastDisconnect?.error;
        const code = error?.output?.statusCode ?? error?.data?.reason ?? error?.statusCode;
        const loggedOut = code === DisconnectReason.loggedOut;
        logger.warn(`Connection closed. Code: ${code}. Details: ${error?.message || 'no details'}.`);
        if (code === 403) logger.error('Code 403: WhatsApp suspended this number.');
        if (loggedOut) {
          logger.error('Session closed by WhatsApp. Delete baileys_auth_info and link again.');
          return;
        }

        if (code === DisconnectReason.restartRequired) reconnectAttempts = 0;

        if (!state.creds.registered) pairingRequested = false;
        scheduleReconnect();
      }

      if (connection === 'open') {
        reconnectAttempts = 0;
        if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
        try { fs.unlinkSync(QR_FILE); } catch {}
        logger.info('Bot Connected');
        startTempCleaner();
      }
    });

    currentSock.ev.on('messages.upsert', handleMessagesUpsert);
  } catch (error) {
    logger.error(`Could not start the connection: ${error?.stack || error}`);
    scheduleReconnect();
  } finally {
    connectionInProgress = false;
  }
}

process.on('unhandledRejection', (r) => logger.error(`Unhandled rejection: ${r?.stack || r}`));
process.on('uncaughtException', (e) => logger.error(`Uncaught exception: ${e?.stack || e}`));

connectToWhatsApp();
