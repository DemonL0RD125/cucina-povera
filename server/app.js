import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { requireAdmin, requireAuth } from "./auth.js";
import publicRoutes from "./routes/public.js";
import adminRoutes from "./routes/admin.js";
import { serveFoodImage } from "./foods.js";

const here = path.dirname(fileURLToPath(import.meta.url));

export function createApp({ origins, staticDir, authMiddleware = requireAuth } = {}) {
  const app = express();
  app.disable("x-powered-by");
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" },
      crossOriginResourcePolicy: { policy: "cross-origin" }
    })
  );
  app.use(
    cors({
      origin: origins || [],
      methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
      allowedHeaders: ["Authorization", "Content-Type"],
      maxAge: 600
    })
  );
  app.use(express.json({ limit: "1mb" }));
  app.use("/api", rateLimit({ windowMs: 15 * 60 * 1000, limit: 600, standardHeaders: true, legacyHeaders: false }));

  app.get("/api/health", (req, res) => res.json({ ok: true }));
  // Images are loaded by <img> tags, which cannot send an Authorization header, so this one route is open.
  app.get("/api/foods/:id/image", serveFoodImage);
  app.use("/api/admin", authMiddleware, requireAdmin, adminRoutes);
  app.use("/api", authMiddleware, publicRoutes);
  app.use("/api", (req, res) => res.status(404).json({ error: "Not found" }));

  if (staticDir) {
    const blocked = here.toLowerCase();
    app.use((req, res, next) => {
      if (/serviceaccount|\.env|node_modules/i.test(req.path)) return res.status(404).end();
      let target;
      try {
        target = path.resolve(staticDir, "." + decodeURIComponent(req.path)).toLowerCase();
      } catch (error) {
        return res.status(400).end();
      }
      if (target === blocked || target.startsWith(blocked + path.sep)) return res.status(404).end();
      return next();
    });
    app.use(express.static(staticDir, { dotfiles: "ignore" }));
  }

  app.use((err, req, res, next) => {
    if (err && err.name === "MulterError") {
      return res.status(400).json({ error: err.code === "LIMIT_FILE_SIZE" ? "Image must be 2 MB or smaller" : "Invalid upload" });
    }
    if (err && err.status && err.status < 500) {
      return res.status(err.status).json({ error: err.type === "entity.too.large" ? "Request too large" : "Bad request" });
    }
    console.error(err);
    return res.status(500).json({ error: "Server error" });
  });

  return app;
}
