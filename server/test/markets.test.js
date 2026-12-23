import test from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../app.js";
import { setCollections } from "../db.js";
import { ensureDefaultMarkets } from "../markets.js";

function fakeCollection() {
  const docs = [];
  const match = (doc, filter) => Object.entries(filter).every(([key, value]) => doc[key] === value);
  return {
    docs,
    createIndex: async () => {},
    distinct: async (field) => [...new Set(docs.map((doc) => doc[field]))],
    find: (filter = {}) => {
      let out = docs.filter((doc) => match(doc, filter));
      const cursor = {
        sort: (spec) => {
          const fields = Object.keys(spec);
          out = [...out].sort((a, b) => {
            for (const field of fields) {
              const order = String(a[field]).localeCompare(String(b[field]));
              if (order) return order;
            }
            return 0;
          });
          return cursor;
        },
        limit: () => cursor,
        toArray: async () => out
      };
      return cursor;
    },
    updateOne: async (filter, update, options = {}) => {
      let doc = docs.find((entry) => match(entry, filter));
      let upsertedCount = 0;
      if (!doc) {
        if (!options.upsert) return { matchedCount: 0, upsertedCount };
        doc = { ...filter, ...(update.$setOnInsert || {}) };
        docs.push(doc);
        upsertedCount = 1;
      }
      Object.assign(doc, update.$set || {});
      return { matchedCount: 1, upsertedCount };
    }
  };
}

async function setup() {
  const marketPrices = fakeCollection();
  const markets = fakeCollection();
  setCollections({ marketPrices, markets, reports: fakeCollection() });
  const authMiddleware = (req, res, next) => {
    const who = req.headers["x-user"];
    if (!who) return res.status(401).json({ error: "Missing token" });
    req.user = { uid: who, name: who, admin: who === "admin" };
    return next();
  };
  const server = createApp({ origins: [], authMiddleware }).listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const send = (path, { method = "GET", user = "admin", body } = {}) =>
    fetch(base + path, {
      method,
      headers: { ...(user ? { "x-user": user } : {}), ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined
    });
  return { marketPrices, markets, send, close: () => { server.closeAllConnections(); server.close(); } };
}

const find = (list, name) => list.find((market) => market.name === name);

test("a new item is added to every other market with a blank price", async () => {
  const t = await setup();
  await ensureDefaultMarkets();
  const added = await t.send("/api/admin/markets/item", {
    method: "POST",
    body: { place: "Himamaylan New Market", item: "Pork", unit: "kg", price: 340 }
  });
  assert.equal(added.status, 201);

  const admin = await (await t.send("/api/admin/markets")).json();
  assert.equal(admin.length, 2);
  assert.deepEqual(find(admin, "Himamaylan New Market").items.map((row) => [row.item, row.price]), [["Pork", 340]]);
  const carbon = find(admin, "Carbon Market").items;
  assert.equal(carbon.length, 1);
  assert.equal(carbon[0].item, "Pork");
  assert.equal(carbon[0].price, null);
  assert.equal(carbon[0].updatedAt, null);
  t.close();
});

test("users never see blank-price rows or empty markets", async () => {
  const t = await setup();
  await ensureDefaultMarkets();
  await t.send("/api/admin/markets/item", { method: "POST", body: { place: "Carbon Market", item: "Eggs", unit: "piece", price: 9 } });
  const user = await (await t.send("/api/markets", { user: "someone" })).json();
  assert.equal(user.length, 1);
  assert.equal(user[0].name, "Carbon Market");
  assert.equal(user[0].items.length, 1);
  assert.equal(user[0].items[0].price, 9);
  t.close();
});

test("editing a blank price sets it, and the other markets stay untouched", async () => {
  const t = await setup();
  await ensureDefaultMarkets();
  await t.send("/api/admin/markets/item", { method: "POST", body: { place: "Himamaylan New Market", item: "Pork", unit: "kg", price: 340 } });
  const put = await t.send("/api/admin/markets/price", {
    method: "PUT",
    body: { place: "Carbon Market", item: "Pork", unit: "kg", price: 360 }
  });
  assert.equal(put.status, 200);
  const admin = await (await t.send("/api/admin/markets")).json();
  assert.equal(find(admin, "Carbon Market").items[0].price, 360);
  assert.equal(find(admin, "Himamaylan New Market").items[0].price, 340);
  const user = await (await t.send("/api/markets", { user: "someone" })).json();
  assert.equal(user.length, 2);
  t.close();
});

test("a new market copies every item with blank prices and keeps existing prices", async () => {
  const t = await setup();
  await ensureDefaultMarkets();
  await t.send("/api/admin/markets/item", { method: "POST", body: { place: "Carbon Market", item: "Eggs", unit: "piece", price: 9 } });
  await t.send("/api/admin/markets/item", { method: "POST", body: { place: "Himamaylan New Market", item: "Bangus", unit: "kg", price: 220 } });

  const created = await t.send("/api/admin/markets", { method: "POST", body: { name: "Tabo-an Market" } });
  assert.equal(created.status, 201);
  const admin = await (await t.send("/api/admin/markets")).json();
  assert.equal(admin.length, 3);
  const added = find(admin, "Tabo-an Market");
  assert.deepEqual(added.items.map((row) => [row.item, row.price]).sort(), [["Bangus", null], ["Eggs", null]]);
  assert.equal(find(admin, "Carbon Market").items.find((row) => row.item === "Eggs").price, 9);

  await t.send("/api/admin/markets/item", { method: "POST", body: { place: "Tabo-an Market", item: "Kangkong", unit: "bundle", price: 15 } });
  const after = await (await t.send("/api/admin/markets")).json();
  assert.equal(find(after, "Carbon Market").items.find((row) => row.item === "Kangkong").price, null);
  t.close();
});

test("an empty market exists and later receives new items", async () => {
  const t = await setup();
  const created = await t.send("/api/admin/markets", { method: "POST", body: { name: "Sunday Market" } });
  assert.equal(created.status, 201);
  const empty = await (await t.send("/api/admin/markets")).json();
  assert.deepEqual(empty, [{ name: "Sunday Market", items: [] }]);

  await t.send("/api/admin/markets/item", { method: "POST", body: { place: "Other Market", item: "Rice", unit: "kg", price: 52 } });
  const admin = await (await t.send("/api/admin/markets")).json();
  assert.equal(find(admin, "Sunday Market").items[0].price, null);
  t.close();
});

test("duplicate and invalid market names are refused, any spelling or case", async () => {
  const t = await setup();
  await ensureDefaultMarkets();
  const same = await t.send("/api/admin/markets", { method: "POST", body: { name: "  carbon   MARKET " } });
  assert.equal(same.status, 409);
  const blank = await t.send("/api/admin/markets", { method: "POST", body: { name: "   " } });
  assert.equal(blank.status, 400);
  const symbols = await t.send("/api/admin/markets", { method: "POST", body: { name: "!!!" } });
  assert.equal(symbols.status, 400);
  assert.equal((await (await t.send("/api/admin/markets")).json()).length, 2);
  t.close();
});

test("deleted items stay deleted when the same item is added elsewhere", async () => {
  const t = await setup();
  await ensureDefaultMarkets();
  await t.send("/api/admin/markets/item", { method: "POST", body: { place: "Carbon Market", item: "Pork", unit: "kg", price: 360 } });
  const removed = await t.send("/api/admin/markets/price", { method: "DELETE", body: { place: "Himamaylan New Market", item: "Pork", unit: "kg" } });
  assert.equal(removed.status, 200);
  await t.send("/api/admin/markets/item", { method: "POST", body: { place: "Carbon Market", item: "pork", unit: "kg", price: 365 } });
  const admin = await (await t.send("/api/admin/markets")).json();
  assert.equal(find(admin, "Himamaylan New Market").items.length, 0);
  assert.equal(find(admin, "Carbon Market").items[0].price, 365);
  t.close();
});

test("only admins can add markets or items; bad input is refused", async () => {
  const t = await setup();
  assert.equal((await t.send("/api/admin/markets", { method: "POST", user: "someone", body: { name: "X Market" } })).status, 403);
  assert.equal((await t.send("/api/admin/markets/item", { method: "POST", user: "someone", body: { place: "A", item: "B", unit: "kg", price: 5 } })).status, 403);
  assert.equal((await t.send("/api/admin/markets", { method: "POST", user: null, body: { name: "X Market" } })).status, 401);
  assert.equal((await t.send("/api/admin/markets/item", { method: "POST", body: { place: "A", item: "B", unit: "kg", price: 0 } })).status, 400);
  assert.equal((await t.send("/api/admin/markets/item", { method: "POST", body: { place: "A", item: "B", unit: "lb", price: 5 } })).status, 400);
  assert.equal((await t.send("/api/admin/markets/item", { method: "POST", body: { place: "", item: "B", unit: "kg", price: 5 } })).status, 400);
  assert.equal(t.marketPrices.docs.length, 0);
  t.close();
});
