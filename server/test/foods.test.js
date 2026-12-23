import test from "node:test";
import assert from "node:assert/strict";
import { Readable, Writable } from "node:stream";
import { ObjectId } from "mongodb";
import { createApp } from "../app.js";
import { setBucket, setCollections } from "../db.js";

// Minimal stand-ins for the MongoDB collection and GridFS bucket, so the routes run without a database.
function fakeCollection() {
  const docs = [];
  const match = (doc, filter) =>
    Object.entries(filter).every(([key, cond]) =>
      cond && typeof cond === "object" && "$ne" in cond ? doc[key] !== cond.$ne : String(doc[key]) === String(cond)
    );
  return {
    docs,
    createIndex: async () => {},
    insertOne: async (doc) => (docs.push({ ...doc }), { insertedId: doc._id }),
    findOne: async (filter) => docs.find((doc) => match(doc, filter)) || null,
    find: (filter = {}) => {
      let out = docs.filter((doc) => match(doc, filter));
      const cursor = {
        sort: (spec) => ((out = [...out].sort((a, b) => String(a.name).localeCompare(String(b.name)) * Object.values(spec)[0])), cursor),
        limit: () => cursor,
        toArray: async () => out
      };
      return cursor;
    },
    findOneAndUpdate: async (filter, update) => {
      const doc = docs.find((entry) => match(entry, filter));
      if (!doc) return null;
      Object.assign(doc, update.$set);
      return doc;
    },
    findOneAndDelete: async (filter) => {
      const index = docs.findIndex((entry) => match(entry, filter));
      return index < 0 ? null : docs.splice(index, 1)[0];
    }
  };
}

function fakeBucket() {
  const files = new Map();
  return {
    files,
    openUploadStream() {
      const id = new ObjectId();
      const chunks = [];
      const stream = new Writable({
        write(chunk, enc, cb) {
          chunks.push(chunk);
          cb();
        },
        final(cb) {
          files.set(String(id), Buffer.concat(chunks));
          cb();
        }
      });
      stream.id = id;
      return stream;
    },
    openDownloadStream(id) {
      const data = files.get(String(id));
      return data ? Readable.from([data]) : new Readable({ read() { this.destroy(new Error("missing")); } });
    },
    async delete(id) {
      if (!files.delete(String(id))) throw new Error("FileNotFound");
    }
  };
}

const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64, 1)]);
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(32, 2)]);

const food = (extra = {}) => ({
  name: "Tortang Talong",
  description: "Eggplant omelette",
  timeMinutes: 20,
  mealTypes: ["breakfast", "lunch", "bogus"],
  allergens: ["egg", "nonsense"],
  nutrition: { calories: 310, protein: 14, carbs: 22, fat: 18 },
  ingredients: [
    { name: "Talong", qty: 200, unit: "g", cost: 18 },
    { name: "Itlog", qty: 2, unit: "piece", cost: 18 }
  ],
  steps: ["Grill", "Dip", "Fry"],
  ...extra
});

async function setup() {
  const foods = fakeCollection();
  const bucket = fakeBucket();
  setCollections({ foods });
  setBucket(bucket);
  const authMiddleware = (req, res, next) => {
    const who = req.headers["x-user"];
    if (!who) return res.status(401).json({ error: "Missing token" });
    req.user = { uid: who, name: who, admin: who === "admin" };
    return next();
  };
  const server = createApp({ origins: [], authMiddleware }).listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const send = (path, { method = "GET", user = "admin", data, image, extra = {} } = {}) => {
    let body;
    if (data !== undefined || image) {
      body = new FormData();
      if (data !== undefined) body.append("data", typeof data === "string" ? data : JSON.stringify(data));
      if (image) body.append("image", new Blob([image.bytes]), image.name || "pic");
      Object.entries(extra).forEach(([key, value]) => body.append(key, value));
    }
    return fetch(base + path, { method, body, headers: user ? { "x-user": user } : {} });
  };
  return { foods, bucket, send, close: () => { server.closeAllConnections(); server.close(); } };
}

test("admin creates a food with a photo; user sees it and its image", async () => {
  const t = await setup();
  const created = await t.send("/api/admin/foods", { method: "POST", data: food(), image: { bytes: JPEG } });
  assert.equal(created.status, 201);
  const body = await created.json();
  assert.equal(body.costPerServing, 36);
  assert.deepEqual(body.mealTypes, ["breakfast", "lunch"]);
  assert.deepEqual(body.allergens, ["egg"]);
  assert.match(body.imageUrl, new RegExp(`^/api/foods/${body.id}/image\\?v=1$`));
  assert.equal(t.bucket.files.size, 1);

  const list = await (await t.send("/api/foods", { user: "someone" })).json();
  assert.equal(list.length, 1);
  assert.equal(list[0].name, "Tortang Talong");
  assert.equal("active" in list[0], false);

  t.close();
});

test("image route works without a token and sends the right type", async () => {
  const t = await setup();
  const created = await (await t.send("/api/admin/foods", { method: "POST", data: food(), image: { bytes: PNG } })).json();
  const res = await t.send(created.imageUrl, { user: null });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("content-type"), "image/png");
  assert.match(res.headers.get("cache-control"), /max-age=/);
  assert.deepEqual(Buffer.from(await res.arrayBuffer()), PNG);
  assert.equal((await t.send(`/api/foods/${new ObjectId()}/image`, { user: null })).status, 404);
  assert.equal((await t.send("/api/foods/not-an-id/image", { user: null })).status, 404);
  t.close();
});

test("non-admins cannot use admin routes; anonymous cannot list foods", async () => {
  const t = await setup();
  assert.equal((await t.send("/api/admin/foods", { user: "bob" })).status, 403);
  assert.equal((await t.send("/api/admin/foods", { method: "POST", user: "bob", data: food() })).status, 403);
  assert.equal((await t.send("/api/foods", { user: null })).status, 401);
  assert.equal(t.foods.docs.length, 0);
  t.close();
});

test("rejects bad input and fake images", async () => {
  const t = await setup();
  const post = (opts) => t.send("/api/admin/foods", { method: "POST", ...opts });
  assert.equal((await post({ data: food({ name: " " }) })).status, 400);
  assert.equal((await post({ data: food({ mealTypes: [] }) })).status, 400);
  assert.equal((await post({ data: food({ ingredients: [] }) })).status, 400);
  assert.equal((await post({ data: food({ ingredients: [{ name: "x", qty: 1, unit: "bad", cost: 1 }] }) })).status, 400);
  assert.equal((await post({ data: food({ nutrition: { calories: "abc", protein: 1, carbs: 1, fat: 1 } }) })).status, 400);
  assert.equal((await post({ data: "{not json" })).status, 400);
  const fake = await post({ data: food(), image: { bytes: Buffer.from("<script>alert(1)</script> not an image"), name: "x.jpg" } });
  assert.equal(fake.status, 400);
  const big = await post({ data: food(), image: { bytes: Buffer.concat([JPEG, Buffer.alloc(2.5 * 1024 * 1024)]) } });
  assert.equal(big.status, 400);
  assert.match((await big.json()).error, /2 MB/);
  assert.equal(t.foods.docs.length, 0);
  assert.equal(t.bucket.files.size, 0);
  t.close();
});

test("editing replaces the photo and removes the old one; hidden foods leave the user catalog", async () => {
  const t = await setup();
  const created = await (await t.send("/api/admin/foods", { method: "POST", data: food(), image: { bytes: JPEG } })).json();
  const firstFile = [...t.bucket.files.keys()][0];

  const edited = await t.send(`/api/admin/foods/${created.id}`, { method: "PUT", data: food({ name: "Talong v2" }), image: { bytes: PNG } });
  assert.equal(edited.status, 200);
  const body = await edited.json();
  assert.equal(body.name, "Talong v2");
  assert.match(body.imageUrl, /v=2$/);
  assert.equal(t.bucket.files.size, 1);
  assert.equal(t.bucket.files.has(firstFile), false);

  const keep = await (await t.send(`/api/admin/foods/${created.id}`, { method: "PUT", data: food({ name: "Talong v3" }) })).json();
  assert.match(keep.imageUrl, /v=2$/);

  const removed = await (await t.send(`/api/admin/foods/${created.id}`, { method: "PUT", data: food(), extra: { removeImage: "true" } })).json();
  assert.equal(removed.imageUrl, "");
  assert.equal(t.bucket.files.size, 0);

  await t.send(`/api/admin/foods/${created.id}`, { method: "PUT", data: food({ active: false }) });
  assert.equal((await (await t.send("/api/foods", { user: "u" })).json()).length, 0);
  assert.equal((await (await t.send("/api/admin/foods")).json()).length, 1);
  assert.equal((await t.send(`/api/admin/foods/${new ObjectId()}`, { method: "PUT", data: food() })).status, 404);
  t.close();
});

test("deleting a food deletes its photo", async () => {
  const t = await setup();
  const created = await (await t.send("/api/admin/foods", { method: "POST", data: food(), image: { bytes: JPEG } })).json();
  assert.equal((await t.send(`/api/admin/foods/${created.id}`, { method: "DELETE" })).status, 200);
  assert.equal(t.foods.docs.length, 0);
  assert.equal(t.bucket.files.size, 0);
  assert.equal((await t.send(`/api/admin/foods/${created.id}`, { method: "DELETE" })).status, 404);
  assert.equal((await t.send("/api/admin/foods/zzz", { method: "DELETE" })).status, 400);
  t.close();
});
