/**
 * notificationService.js
 *
 * Gère les notifications in-app via Server-Sent Events (SSE).
 *
 * Chaque client (navigateur) ouvre une connexion SSE persistante sur
 * GET /api/notifications/stream?playerId=XXX
 *
 * Le serveur peut ensuite pousser des événements en temps réel à un joueur
 * précis ou à toute l'équipe via notifyPlayer() / broadcastToTeam().
 */

const { v4: uuid } = require("uuid");

// Map : playerId → Set de réponses SSE ouvertes
const clients = new Map();

// Historique des 50 dernières notifs (consulté à la reconnexion)
const history = [];
const HISTORY_LIMIT = 50;

// ─── SSE helpers ──────────────────────────────────────────────────────────────

/** Envoie un événement SSE sur une réponse Express. */
function sendSSE(res, event, data) {
  res.write(`event: ${event}\n`);
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Enregistre un nouveau client SSE.
 * À appeler depuis la route GET /stream.
 */
function registerClient(playerId, res) {
  if (!clients.has(playerId)) clients.set(playerId, new Set());
  clients.get(playerId).add(res);

  // Envoie les notifs non lues depuis la dernière heure
  const since  = Date.now() - 60 * 60 * 1000;
  const missed = history.filter(n => n.ts > since && (n.playerId === playerId || n.playerId === "ALL"));
  missed.forEach(n => sendSSE(res, "notification", n));

  console.log(`[SSE] Client connecté : ${playerId} (total: ${countClients()})`);
}

/** Désenregistre un client SSE (connexion fermée). */
function unregisterClient(playerId, res) {
  const set = clients.get(playerId);
  if (!set) return;
  set.delete(res);
  if (set.size === 0) clients.delete(playerId);
  console.log(`[SSE] Client déconnecté : ${playerId} (total: ${countClients()})`);
}

/** Compte le nombre total de connexions SSE ouvertes. */
function countClients() {
  let n = 0;
  clients.forEach(set => { n += set.size; });
  return n;
}

/**
 * Crée et stocke un objet notification, puis le pousse en SSE.
 * @param {string}  playerId  - ID joueur ciblé, ou "ALL" pour broadcast
 * @param {object}  payload   - { type, title, body, color?, data? }
 */
function pushNotification(playerId, payload) {
  const notif = {
    id       : uuid(),
    ts       : Date.now(),
    playerId,
    type     : payload.type  || "info",
    title    : payload.title || "Notification",
    body     : payload.body  || "",
    color    : payload.color || null,
    data     : payload.data  || {},
    read     : false,
  };

  // Archiver
  history.push(notif);
  if (history.length > HISTORY_LIMIT) history.shift();

  // Pousser en SSE
  if (playerId === "ALL") {
    clients.forEach(set => set.forEach(res => sendSSE(res, "notification", notif)));
  } else {
    const set = clients.get(playerId);
    if (set) set.forEach(res => sendSSE(res, "notification", notif));
  }

  return notif;
}

/** Envoie une notification à un joueur précis. */
function notifyPlayer(playerId, payload) {
  return pushNotification(playerId, payload);
}

/** Envoie une notification à tous les clients connectés. */
function broadcastToTeam(payload) {
  return pushNotification("ALL", payload);
}

/** Retourne l'historique pour un joueur (ou global si "ALL"). */
function getHistory(playerId) {
  return history.filter(n => n.playerId === playerId || n.playerId === "ALL");
}

/** Marque une notification comme lue. */
function markRead(notifId) {
  const notif = history.find(n => n.id === notifId);
  if (notif) notif.read = true;
  return notif;
}

module.exports = {
  registerClient,
  unregisterClient,
  notifyPlayer,
  broadcastToTeam,
  getHistory,
  markRead,
  countClients,
};
