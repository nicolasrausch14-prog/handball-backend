/**
 * POST /api/post-session      — soumet un questionnaire post-séance
 * GET  /api/post-session      — toutes les réponses
 * GET  /api/post-session/team — résumé RPE équipe
 */

const express = require("express");
const router  = express.Router();
const store   = require("../store");
const sheets  = require("../services/sheetsService");
const notifs  = require("../services/notificationService");

// ─── POST / ───────────────────────────────────────────────────────────────────
router.post("/", async (req, res, next) => {
  try {
    const { playerId, eventId, rpe, fatiguePost, satisfaction, nouvellesDouleurs, commentaire } = req.body;

    // Validation
    for (const [key, val] of [["rpe", rpe], ["fatiguePost", fatiguePost], ["satisfaction", satisfaction]]) {
      if (typeof val !== "number" || val < 1 || val > 10) {
        return res.status(400).json({ error: `Score '${key}' invalide (attendu 1-10)` });
      }
    }
    const player = store.players.find(p => p.id === playerId);
    if (!player) return res.status(404).json({ error: "Joueur introuvable" });

    const now    = new Date();
    const dateFr = now.toLocaleDateString("fr-FR");
    const heure  = now.toLocaleTimeString("fr-FR", { hour:"2-digit", minute:"2-digit" });

    const entry = {
      id: store.newId("ps"), playerId, eventId,
      date: dateFr, heure,
      rpe, fatiguePost, satisfaction,
      nouvellesDouleurs: !!nouvellesDouleurs,
      commentaire: commentaire || "",
      nom: `${player.prenom} ${player.nom}`,
    };
    store.postSessionResponses.push(entry);

    // Export Google Sheets
    if (store.sheetsConfig.spreadsheetId) {
      sheets.appendRows(store.sheetsConfig.spreadsheetId, "Post_Seance_RPE", [[
        dateFr, heure,
        `${player.prenom} ${player.nom}`, playerId,
        rpe, fatiguePost, satisfaction,
        nouvellesDouleurs ? "Oui" : "Non",
        commentaire || "", eventId || "",
      ]]).catch(err => console.error("[Sheets] Post-session append error:", err.message));
    }

    // Notification de confirmation
    notifs.notifyPlayer(playerId, {
      type  : "postsession_confirm",
      title : "Post-séance enregistré ✓",
      body  : `RPE ${rpe}/10 · Satisfaction ${satisfaction}/10`,
      color : "#00D68F",
    });

    // Alerte coach si RPE > 8 ou nouvelles douleurs
    if (rpe >= 8 || nouvellesDouleurs) {
      notifs.notifyPlayer("coach", {
        type  : "postsession_alert",
        title : `RPE élevé — ${player.prenom} ${player.nom}`,
        body  : `RPE ${rpe}/10${nouvellesDouleurs ? " · Nouvelles douleurs signalées" : ""}`,
        color : "#F59E0B",
        data  : entry,
      });
    }

    res.status(201).json({ success: true, entry });

  } catch (err) { next(err); }
});

// ─── GET / ────────────────────────────────────────────────────────────────────
router.get("/", (_req, res) => res.json(store.postSessionResponses));

// ─── GET /team ────────────────────────────────────────────────────────────────
router.get("/team", (_req, res) => {
  const data = store.postSessionResponses;
  if (data.length === 0) return res.json({ message: "Aucune donnée" });

  const avg = key => (data.reduce((s,r) => s + (r[key]||0), 0) / data.length).toFixed(1);
  const rpeList = data.map(r => ({ nom: r.nom, rpe: r.rpe }));

  res.json({
    nb_reponses  : data.length,
    rpe_moyen    : avg("rpe"),
    fatigue_moy  : avg("fatiguePost"),
    satisfaction : avg("satisfaction"),
    douleurs     : data.filter(r => r.nouvellesDouleurs).length,
    rpe_par_joueur: rpeList,
  });
});

module.exports = router;
