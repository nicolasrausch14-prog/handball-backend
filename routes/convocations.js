/**
 * POST /api/convocations          — envoie des convocations
 * GET  /api/convocations          — historique
 * POST /api/convocations/:id/confirm — un joueur confirme sa présence
 */

const express = require("express");
const router  = express.Router();
const store   = require("../store");
const sheets  = require("../services/sheetsService");
const notifs  = require("../services/notificationService");

// ─── POST / ───────────────────────────────────────────────────────────────────
router.post("/", async (req, res, next) => {
  try {
    const { eventId, playerIds, message } = req.body;
    if (!eventId || !Array.isArray(playerIds) || playerIds.length === 0) {
      return res.status(400).json({ error: "eventId et playerIds requis" });
    }

    const event = store.events.find(e => e.id === eventId);
    if (!event) return res.status(404).json({ error: "Événement introuvable" });

    const now    = new Date();
    const dateFr = now.toLocaleDateString("fr-FR");
    const heure  = now.toLocaleTimeString("fr-FR", { hour:"2-digit", minute:"2-digit" });

    const nomJoueurs = playerIds
      .map(id => store.players.find(p => p.id === id))
      .filter(Boolean)
      .map(p => `${p.prenom} ${p.nom}`);

    // Enregistrer la convocation
    const conv = {
      id: store.newId("c"),
      eventId, playerIds,
      message: message || "",
      dateFr, heure,
      confirmations: {},
    };
    store.convocations.push(conv);

    // Marquer l'événement comme notifié
    event.notifie = true;

    // ── Notification in-app à chaque joueur convoqué ──────────────────────────
    playerIds.forEach(pid => {
      notifs.notifyPlayer(pid, {
        type  : "convocation",
        title : `Convocation — ${event.titre}`,
        body  : `${event.date} à ${event.heure} · ${event.lieu}`,
        color : "#3B82F6",
        data  : { convId: conv.id, eventId, message },
      });
    });

    // ── Notification de confirmation au coach ─────────────────────────────────
    notifs.notifyPlayer("coach", {
      type  : "convocation_sent",
      title : "Convocations envoyées ✓",
      body  : `${playerIds.length} joueurs convoqués pour ${event.titre}`,
      color : "#00D68F",
    });

    // ── Export Sheets ─────────────────────────────────────────────────────────
    if (store.sheetsConfig.spreadsheetId) {
      sheets.appendRows(store.sheetsConfig.spreadsheetId, "Convocations", [[
        dateFr, heure,
        eventId, event.titre,
        nomJoueurs.join(", "),
        message || "",
      ]]).catch(err => console.error("[Sheets] Convocations append error:", err.message));
    }

    res.status(201).json({ success: true, convocation: conv, notifies: playerIds.length });

  } catch (err) { next(err); }
});

// ─── GET / ────────────────────────────────────────────────────────────────────
router.get("/", (_req, res) => res.json(store.convocations));

// ─── POST /:id/confirm ────────────────────────────────────────────────────────
router.post("/:id/confirm", (req, res) => {
  const { playerId, presence } = req.body;
  const conv = store.convocations.find(c => c.id === req.params.id);
  if (!conv) return res.status(404).json({ error: "Convocation introuvable" });

  conv.confirmations[playerId] = presence; // true = présent, false = absent

  const player = store.players.find(p => p.id === playerId);
  const event  = store.events.find(e => e.id === conv.eventId);

  // Notifier le coach de la confirmation
  notifs.notifyPlayer("coach", {
    type  : "confirmation",
    title : `${player ? player.prenom + " " + player.nom : playerId} — ${presence ? "Présent ✓" : "Absent ✗"}`,
    body  : event ? `${event.titre} · ${event.date}` : "",
    color : presence ? "#00D68F" : "#EF4444",
  });

  res.json({ success: true, convId: conv.id, playerId, presence });
});

module.exports = router;
