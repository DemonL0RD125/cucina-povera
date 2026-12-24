import path from "node:path";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { initializeApp, cert, getApps } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

const here = path.dirname(fileURLToPath(import.meta.url));

export const keyFile = () => path.resolve(here, process.env.SERVICE_ACCOUNT_PATH || "serviceAccountKey.json");

export function initAuth() {
  if (getApps().length) return;
  const projectId = process.env.FIREBASE_PROJECT_ID || "cucina-povera-d8929";
  if (existsSync(keyFile())) {
    const key = JSON.parse(readFileSync(keyFile(), "utf8"));
    initializeApp({ credential: cert(key), projectId });
  } else {
    initializeApp({ projectId });
  }
}

export async function requireAuth(req, res, next) {
  const match = /^Bearer (.+)$/.exec(req.headers.authorization || "");
  if (!match) return res.status(401).json({ error: "Missing token" });
  try {
    const decoded = await getAuth().verifyIdToken(match[1]);
    if (decoded.email_verified !== true) return res.status(403).json({ error: "Verify your email first" });
    req.user = {
      uid: decoded.uid,
      email: decoded.email || "",
      name: decoded.name || decoded.email || "User",
      admin: decoded.admin === true
    };
    return next();
  } catch (error) {
    return res.status(401).json({ error: "Invalid token" });
  }
}

export function requireAdmin(req, res, next) {
  if (!req.user || !req.user.admin) return res.status(403).json({ error: "Admin only" });
  return next();
}