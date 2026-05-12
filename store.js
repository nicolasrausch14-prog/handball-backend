/**
 * store.js — Stockage persistant via fichier JSON local.
 * Chargé au démarrage, sauvegardé automatiquement à chaque modification.
 */

const { v4: uuid } = require("uuid");
const fs   = require("fs");
const path = require("path");

const DATA_FILE = path.join(__dirname, "data.json");

const DEFAULTS = {
  players: [
    { id:"p1",  role:"player", nom:"Dupont",  prenom:"Jules",   poste:"Pivot",       statut:"ok",   email:"jules@handball.fr",   password:"jules2026",  name:"Jules Dupont",   initials:"JD" },
    { id:"p2",  role:"player", nom:"Martin",  prenom:"Lucas",   poste:"Ailier G",    statut:"warn", email:"lucas@handball.fr",   password:"lucas2026",  name:"Lucas Martin",   initials:"LM" },
    { id:"p3",  role:"player", nom:"Blanc",   prenom:"Antoine", poste:"Gardien",     statut:"inj",  email:"antoine@handball.fr", password:"ant2026",    name:"Antoine Blanc",  initials:"AB" },
    { id:"p4",  role:"player", nom:"Petit",   prenom:"Remi",    poste:"Demi-centre", statut:"warn", email:"remi@handball.fr",    password:"remi2026",   name:"Remi Petit",     initials:"RP" },
    { id:"p5",  role:"player", nom:"Laurent", prenom:"Tom",     poste:"Arriere D",   statut:"ok",   email:"tom@handball.fr",     password:"tom2026",    name:"Tom Laurent",    initials:"TL" },
    { id:"p6",  role:"player", nom:"Bernard", prenom:"Nicolas", poste:"Ailier D",    statut:"ok",   email:"nicolas@handball.fr", password:"nico2026",   name:"Nicolas Bernard",initials:"NB" },
    { id:"p7",  role:"player", nom:"Robert",  prenom:"Marc",    poste:"Arriere G",   statut:"ok",   email:"marc@handball.fr",    password:"marc2026",   name:"Marc Robert",    initials:"MR" },
    { id:"p8",  role:"player", nom:"Khali",   prenom:"Samir",   poste:"Pivot",       statut:"ok",   email:"samir@handball.fr",   password:"sam2026",    name:"Samir Khali",    initials:"SK" },
    { id:"p9",  role:"player", nom:"Faure",   prenom:"Clement", poste:"Gardien",     statut:"ok",   email:"clement@handball.fr", password:"clem2026",   name:"Clement Faure",  initials:"CF" },
    { id:"p10", role:"player", nom:"Morel",   prenom:"Dylan",   poste:"Demi-centre", statut:"ok",   email:"dylan@handball.fr",   password:"dylan2026",  name:"Dylan Morel",    initials:"DM" },
    { id:"coach",role:"coach", nom:"Coach",   prenom:"Le",      poste:"",            statut:"ok",   email:"coach@handball.fr",   password:"coach2026",  name:"Le Coach",       initials:"CO" },
  ],
  events: [
    { id:"e1", type:"training", titre:"Entrainement",       date:"2026-05-13", heure:"18:30", lieu:"Salle Vauban",      notifie:true  },
    { id:"e2", type:"match",    titre:"Match - US Creteil", date:"2026-05-17", heure:"15:00", lieu:"Deplacement",       notifie:false },
    { id:"e3", type:"training", titre:"Entrainement",       date:"2026-05-19", heure:"19:00", lieu:"Salle Vauban",      notifie:false },
  ],
  wellnessResponses:   [],
  postSessionResponses:[],
  convocations:        [],
  sheetsConfig: { spreadsheetId: null, connected: false },
};

function load() {
  if (!fs.existsSync(DATA_FILE)) {
    console.log("[store] Initialisation avec les donnees par defaut.");
    return JSON.parse(JSON.stringify(DEFAULTS));
  }
  try {
    const data = JSON.parse(fs.readFileSync(DATA_FILE, "utf-8"));
    return {
      players:              data.players              || DEFAULTS.players,
      events:               data.events               || DEFAULTS.events,
      wellnessResponses:    data.wellnessResponses     || [],
      postSessionResponses: data.postSessionResponses  || [],
      convocations:         data.convocations          || [],
      sheetsConfig:         data.sheetsConfig          || DEFAULTS.sheetsConfig,
    };
  } catch (err) {
    console.error("[store] Erreur lecture:", err.message);
    return JSON.parse(JSON.stringify(DEFAULTS));
  }
}

const db = load();
let saveTimer = null;

function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2), "utf-8");
    console.log("[store] Donnees sauvegardees.");
  }, 300);
}

// Proxy : sauvegarde automatique sur chaque push/splice/assignation
function makeArray(arr) {
  return new Proxy(arr, {
    set(target, prop, value) {
      target[prop] = value;
      if (prop !== "length") save();
      return true;
    },
  });
}

const players              = makeArray(db.players);
const events               = makeArray(db.events);
const wellnessResponses    = makeArray(db.wellnessResponses);
const postSessionResponses = makeArray(db.postSessionResponses);
const convocations         = makeArray(db.convocations);
const sheetsConfig         = db.sheetsConfig;

function newId(prefix = "r") { return `${prefix}-${uuid().slice(0, 8)}`; }
function persist() { save(); }

module.exports = { players, events, wellnessResponses, postSessionResponses, convocations, sheetsConfig, newId, persist };
