import test from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../app.js";
import { setCollections } from "../db.js";
import { savePrice, listMarkets } from "../markets.js";

const get = (doc, path) => path.split(".").reduce((value, part) => value?.[part], doc);
function matches(doc, filter) {
  return Object.entries(filter).every(([key, want]) => {
    if (key === "$or") return want.some((part) => matches(doc, part));
    const have = key === "votes.uid" ? doc.votes.map((v) => v.uid) : get(doc, key);
    if (want === null || typeof want !== "object" || want.constructor.name === "ObjectId") return String(have) === String(want);
    return Object.entries(want).every(([op, arg]) =>
      op === "$lte" ? have <= arg : op === "$gt" ? have > arg : op === "$exists" ? (have !== undefined) === arg : !have.includes(arg));
  });
}
function fake() {
  const docs = [];
  const update = (doc, change) => {
    Object.assign(doc, change.$set || {});
    for (const [key, value] of Object.entries(change.$push || {})) doc[key].push(value);
  };
  return {
    docs,
    distinct: async (field) => [...new Set(docs.map((d) => d[field]))],
    find: (filter = {}) => {
      const cursor = { sort: () => cursor, limit: () => cursor, toArray: async () => docs.filter((d) => matches(d, filter)) };
      return cursor;
    },
    findOne: async (filter) => docs.find((d) => matches(d, filter)) || null,
    insertOne: async (doc) => {
      if (doc.open && docs.some((d) => d.open && d.key === doc.key)) throw Object.assign(new Error("dup"), { code: 11000 });
      const _id = String(docs.length + 1).padStart(24, "0");
      docs.push({ ...doc, _id });
      return { insertedId: _id };
    },
    updateMany: async (filter, change) => docs.filter((d) => matches(d, filter)).forEach((d) => update(d, change)),
    updateOne: async (filter, change, options = {}) => {
      let doc = docs.find((d) => matches(d, filter));
      if (!doc) {
        if (!options.upsert) return { matchedCount: 0 };
        doc = { ...filter, ...change.$setOnInsert };
        docs.push(doc);
      }
      update(doc, change);
      return { matchedCount: 1 };
    }
  };
}

const item = { place: "Carbon Market", item: "Pork", unit: "kg" };

async function setup(t) {
  const polls = fake();
  setCollections({ polls, marketPrices: fake(), markets: fake() });
  await savePrice({ ...item, price: 300 }, "admin");
  const authMiddleware = (req, res, next) => {
    const uid = req.headers["x-user"];
    req.user = { uid, admin: uid === "admin" };
    next();
  };
  const server = createApp({ origins: [], authMiddleware }).listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => { server.closeAllConnections(); server.close(); });
  const send = async (path, user = "ana", body) => {
    const res = await fetch(`http://127.0.0.1:${server.address().port}/api${path}`, {
      method: body ? "POST" : "GET",
      headers: { "x-user": user, "Content-Type": "application/json" },
      body: body && JSON.stringify(body)
    });
    return { status: res.status, data: await res.json() };
  };
  const start = (extra) => send("/polls", "ana", { ...item, days: 1, ...extra });
  return { polls, send, start };
}

test("starts one open poll per item and market", async (t) => {
  const { start, send, polls } = await setup(t);
  assert.equal((await start({ seen: 320 })).status, 201);
  assert.equal((await start()).status, 409);
  assert.equal((await send("/polls?place=Carbon%20Market")).data.length, 1);
  polls.docs[0].expiresAt = new Date(0);
  assert.equal((await start()).status, 201);
});

test("rejects unknown items and bad duration", async (t) => {
  const { start } = await setup(t);
  assert.equal((await start({ item: "Gold" })).status, 404);
  assert.equal((await start({ days: 3 })).status, 400);
});

test("allows one vote per account and none after expiry", async (t) => {
  const { start, send, polls } = await setup(t);
  const { data } = await start();
  const path = `/polls/${data.id}/vote`;
  assert.equal((await send(path, "ben", { choice: "up" })).data.counts.up, 1);
  assert.equal((await send(path, "ben", { choice: "down" })).status, 409);
  polls.docs[0].expiresAt = new Date(0);
  assert.equal((await send(path, "cara", { choice: "up" })).status, 409);
});

test("only the creator can close early", async (t) => {
  const { start, send } = await setup(t);
  const { data } = await start();
  assert.equal((await send(`/polls/${data.id}/close`, "ben", {})).status, 403);
  assert.equal((await send(`/polls/${data.id}/close`, "ana", {})).data.open, false);
  assert.equal((await send(`/polls/${data.id}`)).data.open, false);
});

for (const [count, shown] of [[4, 0], [5, 1]]) {
  test(`a closed poll with ${count} votes ${shown ? "reaches" : "does not reach"} admin`, async (t) => {
    const { start, send } = await setup(t);
    const { data } = await start();
    for (let i = 0; i < count; i += 1) await send(`/polls/${data.id}/vote`, `u${i}`, { choice: "up" });
    await send(`/polls/${data.id}/close`, "ana", {});
    assert.equal((await send("/admin/polls", "admin")).data.length, shown);
  });
}

test("admin updates the price or dismisses, once", async (t) => {
  const { start, send } = await setup(t);
  const { data } = await start();
  for (let i = 0; i < 5; i += 1) await send(`/polls/${data.id}/vote`, `u${i}`, { choice: "up" });
  const path = `/admin/polls/${data.id}/resolve`;
  assert.equal((await send(path, "admin", { action: "dismiss" })).status, 409);
  await send(`/polls/${data.id}/close`, "ana", {});
  assert.equal((await send(path, "ana", { action: "dismiss" })).status, 403);
  assert.equal((await send(path, "admin", { action: "update", price: 350 })).status, 200);
  assert.equal((await listMarkets())[0].items[0].price, 350);
  assert.equal((await send(path, "admin", { action: "dismiss" })).status, 409);
});