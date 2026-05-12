/**
 * POST /api/sheets/connect      — connecte un classeur et crée la structure
 * GET  /api/sheets/status       — statut de la connexion
 * GET  /api/sheets/read/:sheet  — lit un onglet
 */

const express = require("express");
const router  = express.Router();
const store   = require("../store");
const sheets  = require("../services/sheetsService");

// Extrait l'ID depuis une URL Google Sheets complète ou un ID direct
function extractId(input) {
  const match = input.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
  return match ? match[1] : input.trim();
}

// ─── POST /connect ────────────────────────────────────────────────────────────
router.post("/connect", async (req, res, next) => {
  try {
    const { url } = req.body;
    if (!url) return res.status(400).json({ error: "url requis" });

    const spreadsheetId = extractId(url);
    const meta          = await sheets.getSpreadsheetMeta(spreadsheetId);

    // Créer les onglets si besoin
    const tabs = await sheets.ensureSheetStructure(spreadsheetId);

    store.sheetsConfig.spreadsheetId = spreadsheetId;
    store.sheetsConfig.connected     = true;

    res.json({
      success       : true,
      spreadsheetId,
      titre         : meta.properties.title,
      tabs_created  : tabs,
    });
  } catch (err) {
    // Erreur d'accès → message clair
    if (err.code === 403 || err.code === 404) {
      return res.status(err.code).json({
        error: "Impossible d'accéder au classeur. Vérifiez que le compte de service y a accès.",
      });
    }
    next(err);
  }
});

// ─── GET /status ──────────────────────────────────────────────────────────────
router.get("/status", (_req, res) => {
  res.json(store.sheetsConfig);
});

// ─── GET /read/:sheet ─────────────────────────────────────────────────────────
router.get("/read/:sheet", async (req, res, next) => {
  try {
    if (!store.sheetsConfig.spreadsheetId) {
      return res.status(400).json({ error: "Aucun classeur connecté" });
    }
    const data = await sheets.readSheet(store.sheetsConfig.spreadsheetId, req.params.sheet);
    res.json({ sheet: req.params.sheet, rows: data.length, data });
  } catch (err) { next(err); }
});

module.exports = router;
