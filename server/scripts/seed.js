import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { close, connect } from "../db.js";
import { ensureSeed } from "../seedData.js";

const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(here, "..", ".env") });

const cols = await connect(
  process.env.MONGODB_URI || "mongodb://127.0.0.1:27017",
  process.env.MONGODB_DB || "cucina_povera"
);
const added = await ensureSeed(cols.ingredients);
console.log(`Added ${added} missing ingredients`);
await close();
