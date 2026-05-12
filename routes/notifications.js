/**
 * GET  /api/notifications/stream?playerId=XXX — connexion SSE persistante
 * GET  /api/notifications?playerId=XXX        — historique
 * POST /api/notifications/:id/read            — marquer comme lu
 * POST /api/notifications/broadcast           — push manuel (coach)
 */

const express = require("express");
const router  = express.Router();
const notifs  = require("../services/notificationService");

// ─── GET /stream ──────────────────────────────────────────────────────────────
router.get("/stream", (req, res) => {
  const { playerId } = req.query;
  if (!playerId) return res.status(400).json({ error: "playerId requis" });

  // En-têtes SSE
  res.setHeader("Content-Type",  "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection",    "keep-alive");
  res.setHeader("X-Accel-Buffering", "no"); // désactive le buffering Nginx
  res.flushHeaders();

  // Ping toutes les 25s pour éviter le timeout du proxy
  const ping = setInterval(() => {
    res.write(": ping\n\n");
  }, 25_000);

  // Événement de connexion initiale
  res.write(`event: connected\ndata: ${JSON.stringify({ playerId, ts: Date.now() })}\n\n`);

  notifs.registerClient(playerId, res);

  req.on("close", () => {
    clearInterval(ping);
    notifs.unregisterClient(playerId, res);
  });
});

// ─── GET / ────────────────────────────────────────────────────────────────────
router.get("/", (req, res) => {
  const { playerId } = req.query;
  if (!playerId) return res.status(400).json({ error: "playerId requis" });
  res.json(notifs.getHistory(playerId));
});

// ─── POST /:id/read ───────────────────────────────────────────────────────────
router.post("/:id/read", (req, res) => {
  const notif = notifs.markRead(req.params.id);
  if (!notif) return res.status(404).json({ error: "Notification introuvable" });
  res.json({ success: true, notif });
});

// ─── POST /broadcast — push manuel du coach ───────────────────────────────────
router.post("/broadcast", (req, res) => {
  const { title, body, color, playerId } = req.body;
  if (!title) return res.status(400).json({ error: "title requis" });

  let notif;
  if (playerId) {
    notif = notifs.notifyPlayer(playerId, { title, body, color });
  } else {
    notif = notifs.broadcastToTeam({ title, body, color });
  }
  res.status(201).json({ success: true, notif });
});

module.exports = router;
