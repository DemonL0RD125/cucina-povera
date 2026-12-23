import { getDb } from "./db.js";
import { normalizeFull, round2 } from "./util.js";

export const DEFAULT_MARKETS = ["Himamaylan New Market", "Carbon Market"];

const marketId = (place) => normalizeFull(place);
const itemId = (item, unit) => `${normalizeFull(item)}|${unit}`;
export const marketKey = (place, item, unit) => `${marketId(place)}|${itemId(item, unit)}`;

async function registerMarket(name) {
  const { markets } = getDb();
  const key = marketId(name);
  if (!key) return;
  await markets.updateOne({ key }, { $setOnInsert: { key, name, createdAt: new Date() } }, { upsert: true });
}

async function knownMarkets() {
  const { markets, marketPrices } = getDb();
  const names = new Map();
  const registered = await markets.find().sort({ name: 1 }).limit(500).toArray();
  registered.forEach(({ key, name }) => names.set(key, name));
  const places = await marketPrices.distinct("place");
  places.forEach((place) => {
    const id = marketId(place);
    if (id && !names.has(id)) names.set(id, place);
  });
  return names;
}

async function addBlank(place, entries, by) {
  const { marketPrices } = getDb();
  const now = new Date();
  for (const { item, unit } of entries) {
    const key = marketKey(place, item, unit);
    await marketPrices.updateOne(
      { key },
      { $setOnInsert: { key, place, item, unit, price: null, updatedAt: now, updatedBy: by, deleted: false } },
      { upsert: true }
    );
  }
}

async function catalog() {
  const { marketPrices } = getDb();
  const docs = await marketPrices.find({ deleted: false }).limit(5000).toArray();
  const entries = new Map();
  docs.forEach(({ item, unit }) => {
    const id = itemId(item, unit);
    if (!entries.has(id)) entries.set(id, { item, unit });
  });
  return [...entries.values()];
}

export async function savePrice({ place, item, unit, price }, by) {
  const { marketPrices } = getDb();
  await registerMarket(place);
  const key = marketKey(place, item, unit);
  await marketPrices.updateOne(
    { key },
    {
      $set: { price: round2(price), updatedAt: new Date(), updatedBy: by, deleted: false },
      $setOnInsert: { key, place, item, unit }
    },
    { upsert: true }
  );
}

export async function addItem({ place, item, unit, price }, by) {
  await savePrice({ place, item, unit, price }, by);
  const own = marketId(place);
  const known = await knownMarkets();
  for (const [id, name] of known) {
    if (id !== own) await addBlank(name, [{ item, unit }], by);
  }
}

export async function createMarket(name, by) {
  const id = marketId(name);
  if (!id) return { error: "Enter a market name" };
  const known = await knownMarkets();
  if (known.has(id)) return { exists: true };
  await registerMarket(name);
  await addBlank(name, await catalog(), by);
  return { ok: true };
}

export async function ensureDefaultMarkets() {
  for (const name of DEFAULT_MARKETS) await registerMarket(name);
}

export async function removePrice({ place, item, unit }, by) {
  const { marketPrices } = getDb();
  const result = await marketPrices.updateOne(
    { key: marketKey(place, item, unit) },
    { $set: { deleted: true, updatedAt: new Date(), updatedBy: by } }
  );
  return result.matchedCount > 0;
}

export async function listMarkets({ all = false } = {}) {
  const { marketPrices } = getDb();
  const names = await knownMarkets();
  const docs = await marketPrices.find({ deleted: false }).sort({ place: 1, item: 1 }).limit(5000).toArray();
  const markets = new Map();
  if (all) names.forEach((name, id) => markets.set(id, { name, items: [] }));
  docs.forEach(({ key, place, item, unit, price, updatedAt }) => {
    const priced = price !== null && price !== undefined;
    if (!all && !priced) return;
    const id = key.split("|")[0];
    if (!markets.has(id)) markets.set(id, { name: names.get(id) || place, items: [] });
    markets.get(id).items.push({ item, price: priced ? price : null, unit, updatedAt: priced ? updatedAt : null });
  });
  return [...markets.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export async function backfillMarkets() {
  const { reports, marketPrices } = getDb();
  const approved = await reports.find({ status: "approved" }).sort({ createdAt: -1 }).toArray();
  for (const { place, item, unit, price, reviewedAt, createdAt } of approved) {
    if (!place) continue;
    const key = marketKey(place, item, unit);
    await marketPrices.updateOne(
      { key },
      { $setOnInsert: { key, place, item, unit, price, updatedAt: reviewedAt || createdAt, deleted: false } },
      { upsert: true }
    );
  }
}