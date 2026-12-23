import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { getAuth } from "firebase-admin/auth";
import { initAuth, keyFile } from "../auth.js";

const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(here, "..", ".env") });

const email = process.argv[2];
if (!email) {
  console.error("Usage: npm run set-admin -- you@gmail.com");
  process.exit(1);
}
if (!existsSync(keyFile())) {
  console.error(`Service account key not found at ${keyFile()}`);
  console.error("Firebase console > Project settings > Service accounts > Generate new private key");
  process.exit(1);
}

initAuth();
try {
  const user = await getAuth().getUserByEmail(email);
  await getAuth().setCustomUserClaims(user.uid, { admin: true });
  console.log(`${email} is now an admin. Sign out and sign in again to refresh the token.`);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
