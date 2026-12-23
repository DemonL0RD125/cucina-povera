import { ObjectId } from "mongodb";

export const UNITS = ["kg", "L", "piece", "bundle", "can", "pack"];

export const MEAL_TYPES = ["breakfast", "lunch", "dinner"];
export const ALLERGEN_KEYS = ["peanut", "treenut", "shellfish", "fish", "egg", "dairy", "soy", "wheat"];
export const FOOD_UNITS = ["g", "kg", "ml", "L", "piece", "clove", "tbsp", "tsp", "cup", "can", "pack", "bundle"];

export const wrap = (handler) => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next);
};

export const str = (value, max) => (typeof value === "string" ? value.trim().slice(0, max) : "");

export const num = (value, min, max) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= min && parsed <= max ? parsed : null;
};

export const round2 = (value) => Math.round(value * 100) / 100;

export function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

export function list(value, maxItems, maxLength) {
  if (!Array.isArray(value)) return [];
  return value
    .slice(0, maxItems)
    .map((entry) => str(entry, maxLength))
    .filter(Boolean);
}

export function normalizeFull(text) {
  return String(text)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function normalizeBase(text) {
  return normalizeFull(String(text).replace(/\([^)]*\)/g, " "));
}

export function toObjectId(value) {
  if (typeof value !== "string" || !ObjectId.isValid(value)) return null;
  const id = new ObjectId(value);
  return id.toHexString() === value.toLowerCase() ? id : null;
}

export function strip(value, depth = 0) {
  if (depth > 8) return null;
  if (Array.isArray(value)) return value.slice(0, 500).map((entry) => strip(entry, depth + 1));
  if (value && typeof value === "object") {
    const out = {};
    for (const [key, entry] of Object.entries(value)) {
      if (key.startsWith("$") || key.includes(".") || key === "__proto__") continue;
      out[key] = strip(entry, depth + 1);
    }
    return out;
  }
  if (typeof value === "string") return value.slice(0, 2000);
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  if (typeof value === "boolean" || value === null) return value;
  return null;
}
