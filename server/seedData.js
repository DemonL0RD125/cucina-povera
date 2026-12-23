import { normalizeBase, normalizeFull } from "./util.js";

export const seedIngredients = [
  { name: "Bigas (well-milled)", unit: "kg", price: 52, previous: 50 },
  { name: "Itlog (medium)", unit: "piece", price: 9, previous: 8 },
  { name: "Kamatis", unit: "kg", price: 80, previous: 100 },
  { name: "Sibuyas (pula)", unit: "kg", price: 120, previous: 110 },
  { name: "Bawang", unit: "kg", price: 140, previous: 150 },
  { name: "Manok (whole)", unit: "kg", price: 190, previous: 185 },
  { name: "Baboy (liempo)", unit: "kg", price: 320, previous: 310 },
  { name: "Repolyo", unit: "kg", price: 70, previous: 90 },
  { name: "Sardinas", unit: "can", price: 24, previous: 23 },
  { name: "Kangkong", unit: "bundle", price: 15, previous: 15 },
  { name: "Talong", unit: "kg", price: 90, previous: 80 },
  { name: "Toyo", unit: "L", price: 80, previous: 80 },
  { name: "Mantika", unit: "L", price: 110, previous: 105 }
];

export async function ensureSeed(ingredients) {
  const now = new Date();
  const operations = seedIngredients.map((item) => ({
    updateOne: {
      filter: { key: normalizeFull(item.name) },
      update: {
        $setOnInsert: {
          name: item.name,
          key: normalizeFull(item.name),
          base: normalizeBase(item.name),
          unit: item.unit,
          price: item.price,
          previous: item.previous,
          reports: 0,
          updated: now,
          createdAt: now
        }
      },
      upsert: true
    }
  }));
  const result = await ingredients.bulkWrite(operations);
  return result.upsertedCount;
}
