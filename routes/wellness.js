/**
 * POST /api/wellness          — soumet un questionnaire wellness
 * GET  /api/wellness          — récupère toutes les réponses
 * GET  /api/wellness/team     — résumé agrégé de l'équipe
 * GET  /api/wellness/:eventId — réponses pour un événement
 */

const express  = require("express");
const router   = express.Router();
const store    = require("../store");
const sheets   = require("../services/sheetsService");
const notifs   = require("../services/notificationService");

const ALERT_THRESHOLD = 5; // score < 5 → alerte coach

// ─── POST / ───────────────────────────────────────────────────────────────────
router.post("/", async (req, res, next) => {
  try {
    const { playerId, eventId, fatigue, sommeil, humeur, douleur, stress } = req.body;

    // Validation
    const scores = { fatigue, sommeil, humeur, douleur, stress };
    for (const [key, val] of Object.entries(scores)) {
      if (typeof val !== "number" || val < 1 || val > 10) {
        return res.status(400).json({ error: `Score '${key}' invalide (attendu 1-10)` });
      }
    }
    const player = store.players.find(p => p.id === playerId);
    if (!player) return res.status(404).json({ error: "Joueur introuvable" });

    const now     = new Date();
    const dateFr  = now.toLocaleDateString("fr-FR");
    const heure   = now.toLocaleTimeString("fr-FR", { hour:"2-digit", minute:"2-digit" });
    const moyenne = ((fatigue + sommeil + humeur + douleur + stress) / 5).toFixed(2);

    // Stocker en mémoire
    const entry = {
      id: store.newId("w"), playerId, eventId,
      date: dateFr, heure, moyenne: parseFloat(moyenne),
      ...scores,
      nom: `${player.prenom} ${player.nom}`,
    };
    store.wellnessResponses.push(entry);

    // Export Google Sheets (non-bloquant)
    if (store.sheetsConfig.spreadsheetId) {
      sheets.appendRows(store.sheetsConfig.spreadsheetId, "Wellness_Avant_Seance", [[
        dateFr, heure,
        `${player.prenom} ${player.nom}`, playerId,
        fatigue, sommeil, humeur, douleur, stress,
        moyenne, eventId || "",
      ]]).catch(err => console.error("[Sheets] Wellness append error:", err.message));
    }

    // Notifications in-app
    // 1. Confirmation au joueur
    notifs.notifyPlayer(playerId, {
      type  : "wellness_confirm",
      title : "Wellness enregistré ✓",
      body  : `Score moyen : ${moyenne}/10`,
      color : "#00D68F",
      data  : entry,
    });

    // 2. Alerte au coach si score bas
    const lowScores = Object.entries(scores).filter(([, v]) => v < ALERT_THRESHOLD);
    if (lowScores.length > 0) {
      const labels = { fatigue:"Fatigue", sommeil:"Sommeil", humeur:"Humeur", douleur:"Douleurs", stress:"Stress" };
      const detail = lowScores.map(([k, v]) => `${labels[k]} ${v}/10`).join(", ");

      notifs.notifyPlayer("coach", {
        type  : "wellness_alert",
        title : `⚠ Alerte wellness — ${player.prenom} ${player.nom}`,
        body  : detail,
        color : "#EF4444",
        data  : { playerId, entry, lowScores },
      });

      // Mettre à jour statut du joueur
      player.statut = "warn";
    }

    res.status(201).json({ success: true, entry, alerts: lowScores.length });

  } catch (err) { next(err); }
});

// ─── GET / ────────────────────────────────────────────────────────────────────
router.get("/", (_req, res) => {
  res.json(store.wellnessResponses);
});

// ─── GET /team ────────────────────────────────────────────────────────────────
router.get("/team", (_req, res) => {
  const recent = store.wellnessResponses;
  if (recent.length === 0) return res.json({ message: "Aucune donnée" });

  // Dernière réponse par joueur
  const latestByPlayer = {};
  recent.forEach(r => {
    if (!latestByPlayer[r.playerId] || r.date > latestByPlayer[r.playerId].date) {
      latestByPlayer[r.playerId] = r;
    }
  });

  const vals = Object.values(latestByPlayer);
  const avg  = key => (vals.reduce((s,r) => s + (r[key]||0), 0) / vals.length).toFixed(1);

  res.json({
    nb_reponses : vals.length,
    moyennes    : {
      fatigue : avg("fatigue"),
      sommeil : avg("sommeil"),
      humeur  : avg("humeur"),
      douleur : avg("douleur"),
      stress  : avg("stress"),
      global  : avg("moyenne"),
    },
    alertes : vals.filter(r => r.moyenne < ALERT_THRESHOLD).map(r => ({
      playerId : r.playerId,
      nom      : r.nom,
      moyenne  : r.moyenne,
    })),
  });
});

// ─── GET /:eventId ────────────────────────────────────────────────────────────
router.get("/:eventId", (req, res) => {
  const data = store.wellnessResponses.filter(r => r.eventId === req.params.eventId);
  res.json(data);
});

module.exports = router;
