# Cucina Povera server

Node.js + Express + MongoDB backend. Firebase handles sign-in and AI in the browser. This server checks the Firebase token on every request and stores data in MongoDB.

## Folder layout

Keep the server outside your web folder so its secrets are never served:

```
cucina-povera/
  web/        firebase-config.js, dashboard.*, user/
  server/     this folder
```

## 1. Install

1. Node.js 20 or newer.
2. MongoDB Community Server (default port 27017), or a free MongoDB Atlas cluster. For Atlas, put its connection string in `MONGODB_URI`.

## 2. Configure

```
cd server
npm install
copy .env.example .env        (macOS/Linux: cp .env.example .env)
```

Edit `.env`:

- `STATIC_DIR=../web` serves your dashboards from this server at http://localhost:3000.
- `MONGODB_URI` only if MongoDB is not on this laptop.
- `HOST=0.0.0.0` only if other devices on your Wi-Fi must reach the server.

## 3. Make yourself admin

1. Firebase console > Project settings > Service accounts > Generate new private key.
2. Save the file as `server/serviceAccountKey.json`. Never share it or commit it.
3. Sign in once on the user dashboard with your Google account, then run:

```
npm run set-admin -- you@gmail.com
```

4. Sign out and sign in again so the new token carries the admin claim.

The key is only needed for this step. Token checks work without it.

## 4. Run

```
npm start
```

First start creates the indexes and seeds 13 ingredients. Open:

- Admin: http://localhost:3000/dashboard.html
- Users: http://localhost:3000/user/user-dashboard.html

In `firebase-config.js` set:

```
export const BACKEND_URL = "http://localhost:3000";
```

If you use VS Code Live Server instead, keep it on `localhost:5500` (not 127.0.0.1) and leave `STATIC_DIR` empty.

## Reaching it from a phone or the internet

Firebase sign-in only works on authorized domains, and a raw LAN IP is not one. Use a tunnel such as Cloudflare Tunnel (`cloudflared tunnel --url http://localhost:3000`) or ngrok. Add the tunnel's domain under Firebase Authentication > Settings > Authorized domains. The laptop must stay on and awake.

## Foods catalog (admin form, GridFS photos, AI picks)

Admins add foods on `web/admin-foods.html` (open http://localhost:3000/admin-foods.html). Each food has a name, meal types, nutrition per serving, allergens, ingredients with a cost per person, cooking steps and a photo.

- Food data lives in the `foods` collection. Photos live in MongoDB GridFS (`foodImages.files` and `foodImages.chunks`), so `mongodump` backs up both.
- Photos must be JPG, PNG or WebP and at most 2 MB. The server checks the file's real type, not its name.
- Users get the visible foods from `GET /api/foods`. The AI in the user app only chooses from that list, by food id. Foods that contain an allergen the user ticked are removed before the AI sees them.
- `GET /api/foods/:id/image` needs no token, because an `<img>` tag cannot send one. Everything else needs the Firebase token.
- Deleting a food deletes its photo. Replacing a photo deletes the old one.

Run the route tests with `npm test`. They use an in-memory stand-in for MongoDB, so they do not need a database.

## How prices update

1. A user sends a report. The server flags it if the price is more than 40% from the current price, the unit differs, or the item is unknown.
2. An admin approves or rejects it.
3. On approval the official price becomes the median of all approved reports for that ingredient in the last 7 days. The old price is kept as `previous`.
4. An approved report for an unknown item creates a new ingredient.
5. A unit mismatch cannot be approved. Reject it.

## API

All routes need `Authorization: Bearer <Firebase ID token>`.

| Route | Who |
| --- | --- |
| GET /api/ingredients, GET /api/foods | any user |
| GET, POST /api/plans, DELETE /api/plans/:id | own plans |
| POST /api/reports, GET /api/reports/mine | any user, 30 reports a day |
| GET /api/admin/reports, /ingredients, /recipes, /foods | admin |
| POST /api/admin/foods, PUT, DELETE /api/admin/foods/:id | admin (multipart: `data` JSON + optional `image`) |
| GET /api/foods/:id/image | public |
| POST /api/admin/reports/:id/approve, /reject | admin |
| POST /api/admin/summaries | admin |

GET /api/health needs no token.

## Back up your data

```
mongodump --db cucina_povera --out backup
```
