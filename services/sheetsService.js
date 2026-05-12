/**
 * sheetsService.js
 * Centralise toutes les interactions avec l'API Google Sheets v4.
 *
 * Authentification : compte de service (JSON key) via variable d'environnement
 * GOOGLE_SERVICE_ACCOUNT_KEY (valeur base64 du fichier .json).
 */

const { google } = require("googleapis");

// ─── Auth ─────────────────────────────────────────────────────────────────────
function getAuth() {
  const keyRaw = process.env.GOOGLE_SERVICE_ACCOUNT_KEY;
  if (!keyRaw) throw new Error("GOOGLE_SERVICE_ACCOUNT_KEY manquant dans .env");

  const key = JSON.parse(
    Buffer.from(keyRaw, "base64").toString("utf-8")
  );

  return new google.auth.GoogleAuth({
    credentials: key,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });
}

// ─── Sheets client ────────────────────────────────────────────────────────────
async function getSheetsClient() {
  const auth   = getAuth();
  const client = await auth.getClient();
  return google.sheets({ version: "v4", auth: client });
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Ajoute une ou plusieurs lignes à un onglet (append). */
async function appendRows(spreadsheetId, sheetName, rows) {
  const sheets = await getSheetsClient();
  const range  = `${sheetName}!A1`;

  const response = await sheets.spreadsheets.values.append({
    spreadsheetId,
    range,
    valueInputOption : "USER_ENTERED",
    insertDataOption : "INSERT_ROWS",
    requestBody      : { values: rows },
  });

  return response.data.updates;
}

/** Lit toutes les valeurs d'un onglet. */
async function readSheet(spreadsheetId, sheetName) {
  const sheets   = await getSheetsClient();
  const range    = `${sheetName}!A:Z`;
  const response = await sheets.spreadsheets.values.get({ spreadsheetId, range });
  return response.data.values || [];
}

/** Vérifie que le classeur est accessible et retourne ses métadonnées. */
async function getSpreadsheetMeta(spreadsheetId) {
  const sheets   = await getSheetsClient();
  const response = await sheets.spreadsheets.get({ spreadsheetId, fields: "spreadsheetId,properties,sheets" });
  return response.data;
}

/**
 * Crée les onglets nécessaires s'ils n'existent pas encore,
 * et ajoute les en-têtes de colonnes.
 */
async function ensureSheetStructure(spreadsheetId) {
  const sheets = await getSheetsClient();
  const meta   = await getSpreadsheetMeta(spreadsheetId);
  const existingNames = meta.sheets.map(s => s.properties.title);

  const TABS = [
    {
      name    : "Wellness_Avant_Seance",
      headers : ["Date", "Heure", "Joueur", "ID_Joueur", "Fatigue", "Sommeil", "Humeur", "Douleurs", "Stress", "Score_Moyen", "Evenement_ID"],
    },
    {
      name    : "Post_Seance_RPE",
      headers : ["Date", "Heure", "Joueur", "ID_Joueur", "RPE", "Fatigue_Post", "Satisfaction", "Nouvelles_Douleurs", "Commentaire", "Evenement_ID"],
    },
    {
      name    : "Calendrier_Evenements",
      headers : ["ID", "Type", "Titre", "Date", "Heure", "Lieu", "Wellness_Avant", "Nb_Convoques", "Statut"],
    },
    {
      name    : "Effectif_Joueurs",
      headers : ["ID", "Nom", "Prenom", "Poste", "Statut", "Email", "Telephone"],
    },
    {
      name    : "Convocations",
      headers : ["Date_Envoi", "Heure_Envoi", "Evenement_ID", "Evenement_Titre", "Joueurs_Convoques", "Message"],
    },
    {
      name    : "Alertes_Wellness",
      headers : ["Date", "Heure", "Joueur", "Indicateur", "Score", "Seuil", "Evenement_ID"],
    },
  ];

  // Créer les onglets manquants
  const toCreate = TABS.filter(t => !existingNames.includes(t.name));
  if (toCreate.length > 0) {
    await sheets.spreadsheets.batchUpdate({
      spreadsheetId,
      requestBody: {
        requests: toCreate.map(t => ({
          addSheet: { properties: { title: t.name } },
        })),
      },
    });
  }

  // Écrire les en-têtes sur la ligne 1 pour chaque onglet
  for (const tab of TABS) {
    const existing = await readSheet(spreadsheetId, tab.name);
    if (existing.length === 0) {
      await sheets.spreadsheets.values.update({
        spreadsheetId,
        range           : `${tab.name}!A1`,
        valueInputOption: "RAW",
        requestBody     : { values: [tab.headers] },
      });
    }
  }

  return TABS.map(t => t.name);
}

module.exports = { appendRows, readSheet, getSpreadsheetMeta, ensureSheetStructure };
