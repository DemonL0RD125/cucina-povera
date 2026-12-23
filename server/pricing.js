import { getDb } from "./db.js";
import { median, normalizeBase, normalizeFull, round2 } from "./util.js";

export const DEVIATION_LIMIT = 0.4;
export const WINDOW_DAYS = 7;

export async function findIngredient(item) {
  const { ingredients } = getDb();
  const exact = await ingredients.findOne({ key: normalizeFull(item) });
  if (exact) return exact;
  const base = normalizeBase(item);
  if (!base) return null;
  const matches = await ingredients.find({ base }).limit(2).toArray();
  return matches.length === 1 ? matches[0] : null;
}

export function buildFlag(ingredient, report) {
  if (!ingredient) return "No matching ingredient yet";
  if (ingredient.unit !== report.unit) return `Unit differs: this ingredient is priced per ${ingredient.unit}`;
  const gap = Math.abs(report.price - ingredient.price) / ingredient.price;
  if (gap > DEVIATION_LIMIT) {
    const side = report.price > ingredient.price ? "above" : "below";
    return `Far ${side} the current price of ${ingredient.price}`;
  }
  return "";
}

async function createIngredient(report, now) {
  const { ingredients } = getDb();
  const key = normalizeFull(report.item);
  await ingredients.updateOne(
    { key },
    {
      $setOnInsert: {
        name: report.item,
        key,
        base: normalizeBase(report.item),
        unit: report.unit,
        price: report.price,
        previous: report.price,
        reports: 0,
        updated: now,
        createdAt: now
      }
    },
    { upsert: true }
  );
  return ingredients.findOne({ key });
}

export async function approveReport(report, adminUid) {
  const { reports, ingredients } = getDb();
  let ingredient = await findIngredient(report.item);
  if (ingredient && ingredient.unit !== report.unit) {
    return { error: `This ingredient is priced per ${ingredient.unit}, but the report is per ${report.unit}.` };
  }

  const now = new Date();
  const claimed = await reports.findOneAndUpdate(
    { _id: report._id, status: "pending" },
    { $set: { status: "approved", reviewedAt: now, reviewedBy: adminUid } },
    { returnDocument: "after" }
  );
  if (!claimed) return { error: "Report not found or already reviewed." };

  if (!ingredient) ingredient = await createIngredient(report, now);
  await reports.updateOne({ _id: report._id }, { $set: { ingredientId: ingredient._id } });

  const since = new Date(now.getTime() - WINDOW_DAYS * 86400000);
  const recent = await reports
    .find({ ingredientId: ingredient._id, status: "approved", reviewedAt: { $gte: since } }, { projection: { price: 1 } })
    .toArray();
  const price = round2(median(recent.map((entry) => entry.price)));

  const set = { price, updated: now };
  if (price !== ingredient.price) set.previous = ingredient.price;
  const updated = await ingredients.findOneAndUpdate(
    { _id: ingredient._id },
    { $set: set, $inc: { reports: 1 } },
    { returnDocument: "after" }
  );
  return { report: { ...claimed, ingredientId: ingredient._id }, ingredient: updated };
}

export async function rejectReport(report, adminUid) {
  const { reports } = getDb();
  const updated = await reports.findOneAndUpdate(
    { _id: report._id, status: "pending" },
    { $set: { status: "rejected", reviewedAt: new Date(), reviewedBy: adminUid } },
    { returnDocument: "after" }
  );
  return updated ? { report: updated } : { error: "Report not found or already reviewed." };
}
