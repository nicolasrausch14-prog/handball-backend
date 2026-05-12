require("dotenv").config();
const express = require("express");
const cors    = require("cors");

const sheetsRouter        = require("./routes/sheets");
const eventsRouter        = require("./routes/events");
const playersRouter       = require("./routes/players");
const wellnessRouter      = require("./routes/wellness");
const postSessionRouter   = require("./routes/postSession");
const convocationsRouter  = require("./routes/convocations");
const notificationsRouter = require("./routes/notifications");

const app  = express();
const PORT = process.env.PORT || 3001;

// ─── Middleware ───────────────────────────────────────────────────────────────
app.use(cors({ origin: process.env.FRONTEND_URL || "http://localhost:3000" }));
app.use(express.json());

// Request logger (dev)
app.use((req, _res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
  next();
});

// ─── Routes ───────────────────────────────────────────────────────────────────
app.use("/api/sheets",        sheetsRouter);
app.use("/api/events",        eventsRouter);
app.use("/api/players",       playersRouter);
app.use("/api/wellness",      wellnessRouter);
app.use("/api/post-session",  postSessionRouter);
app.use("/api/convocations",  convocationsRouter);
app.use("/api/notifications", notificationsRouter);

// Health check
app.get("/health", (_req, res) => res.json({ status: "ok", ts: new Date().toISOString() }));

// Global error handler
app.use((err, _req, res, _next) => {
  console.error("[ERROR]", err.message);
  res.status(err.status || 500).json({ error: err.message || "Internal server error" });
});

app.listen(PORT, () => console.log(`\n🤾 Handball API running on http://localhost:${PORT}\n`));

module.exports = app;
