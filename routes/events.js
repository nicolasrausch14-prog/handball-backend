const express = require("express");
const router  = express.Router();
const store   = require("../store");
const sheets  = require("../services/sheetsService");

router.get("/", (_req, res) => res.json(store.events));

router.post("/", async (req, res, next) => {
  try {
    const { type, titre, date, heure, lieu, description, playerIds, wellness } = req.body;
    if (!titre || !date) return res.status(400).json({ error: "titre et date requis" });
    const ev = {
      id: store.newId("e"), type: type||"training",
      titre, date, heure: heure||"", lieu: lieu||"",
      description: description||"", playerIds: playerIds||[],
      wellness: wellness||"2h", notifie: false,
    };
    store.events.push(ev);
    res.status(201).json(ev);
  } catch (err) { next(err); }
});

router.put("/:id", (req, res) => {
  const idx = store.events.findIndex(e => e.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: "Evenement introuvable" });
  Object.assign(store.events[idx], req.body);
  store.persist();
  res.json(store.events[idx]);
});

router.delete("/:id", (req, res) => {
  const idx = store.events.findIndex(e => e.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: "Evenement introuvable" });
  store.events.splice(idx, 1);
  res.json({ success: true });
});

module.exports = router;
