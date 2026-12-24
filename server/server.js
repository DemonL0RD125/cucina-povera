import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { initAuth } from "./auth.js";
import { close, connect } from "./db.js";
import { ensureSeed } from "./seedData.js";
import { createApp } from "./app.js";
import { backfillMarkets, ensureDefaultMarkets } from "./markets.js";

const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(here, ".env") });

const port = Number(process.env.PORT) || 3000;
const host = process.env.HOST || "127.0.0.1";
const uri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017";
const origins = (process.env.CORS_ORIGINS || "http://localhost:3000,http://localhost:5500")
  .split(",")
  .map((entry) => entry.trim())
  .filter(Boolean);
const staticDir = process.env.STATIC_DIR ? path.resolve(here, process.env.STATIC_DIR) : null;

async function start() {
  initAuth();
  let cols;
  try {
    cols = await connect(uri, process.env.MONGODB_DB || "cucina_povera");
  } catch (error) {
    console.error("Cannot reach MongoDB. Check MONGODB_URI and Atlas network access.");
    console.error(error.message);
    process.exit(1);
  }

  if ((await cols.ingredients.estimatedDocumentCount()) === 0) {
    const added = await ensureSeed(cols.ingredients);
    console.log(`Seeded ${added} ingredients`);
  }

  await backfillMarkets();
  await ensureDefaultMarkets();

  const app = createApp({ origins, staticDir });
  const server = app.listen(port, host, () => {
    console.log(`Cucina Povera server on http://${host}:${port}`);
    if (staticDir) console.log(`Serving web files from ${staticDir}`);
  });

  const stop = async () => {
    server.close();
    await close();
    process.exit(0);
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
}

start();