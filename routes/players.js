const express = require("express");
const router  = express.Router();
const store   = require("../store");

// GET tous les membres (joueurs + coachs)
router.get("/", (_req, res) => res.json(store.players));

// GET un membre
router.get("/:id", (req, res) => {
  const p = store.players.find(p => p.id === req.params.id);
  if (!p) return res.status(404).json({ error: "Membre introuvable" });
  res.json(p);
});

// POST ajouter un membre
router.post("/", (req, res) => {
  const { prenom, nom, role, poste, statut, email, password } = req.body;
  if (!prenom || !nom)  return res.status(400).json({ error: "prenom et nom requis" });
  if (!email)           return res.status(400).json({ error: "email requis" });

  // Vérifier email unique
  if (store.players.find(p => p.email === email)) {
    return res.status(409).json({ error: "Cet email existe déjà" });
  }

  const member = {
    id:       store.newId(role === "coach" ? "coach" : "p"),
    role:     role     || "player",
    prenom, nom,
    name:     `${prenom} ${nom}`,
    initials: `${prenom[0]||""}${nom[0]||""}`.toUpperCase(),
    poste:    poste    || "",
    statut:   statut   || "ok",
    email,
    password: password || "",
  };

  store.players.push(member);
  res.status(201).json(member);
});

// PUT modifier un membre
router.put("/:id", (req, res) => {
  const idx = store.players.findIndex(p => p.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: "Membre introuvable" });

  const { prenom, nom } = req.body;
  Object.assign(store.players[idx], req.body);
  if (prenom || nom) {
    const p = store.players[idx];
    p.name     = `${p.prenom} ${p.nom}`;
    p.initials = `${p.prenom[0]||""}${p.nom[0]||""}`.toUpperCase();
  }
  store.persist();
  res.json(store.players[idx]);
});

// DELETE supprimer un membre
router.delete("/:id", (req, res) => {
  const idx = store.players.findIndex(p => p.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: "Membre introuvable" });
  store.players.splice(idx, 1);
  res.json({ success: true });
});

// POST login
router.post("/login", (req, res) => {
  const { email, password } = req.body;
  const user = store.players.find(p =>
    p.email === (email||"").trim().toLowerCase() && p.password === password
  );
  if (!user) return res.status(401).json({ error: "Email ou mot de passe incorrect" });
  const { password: _, ...safeUser } = user;
  res.json({ success: true, user: safeUser });
});

module.exports = router;
