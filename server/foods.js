import { ObjectId } from "mongodb";
import { getBucket, getDb } from "./db.js";
import { ALLERGEN_KEYS, FOOD_UNITS, MEAL_TYPES, list, num, round2, str, toObjectId, wrap } from "./util.js";

export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

// Decide the type from the file's own bytes, never from the name or the browser's claim.
export function sniffImage(buffer) {
  if (!buffer || buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "image/jpeg";
  if (buffer.subarray(0, 8).equals(PNG)) return "image/png";
  if (buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP") return "image/webp";
  return null;
}

// Turns the admin form's JSON into a clean food document, or { error }.
export function readFood(raw) {
  let body = raw;
  if (typeof raw === "string") {
    try {
      body = JSON.parse(raw);
    } catch (error) {
      return { error: "Invalid form data" };
    }
  }
  if (!body || typeof body !== "object") return { error: "Invalid form data" };

  const name = str(body.name, 80);
  if (!name) return { error: "Give the food a name" };

  const mealTypes = MEAL_TYPES.filter((type) => Array.isArray(body.mealTypes) && body.mealTypes.includes(type));
  if (!mealTypes.length) return { error: "Pick at least one meal type" };

  const nutrition = {
    calories: num(body.nutrition && body.nutrition.calories, 0, 5000),
    protein: num(body.nutrition && body.nutrition.protein, 0, 500),
    carbs: num(body.nutrition && body.nutrition.carbs, 0, 1000),
    fat: num(body.nutrition && body.nutrition.fat, 0, 500)
  };
  if (Object.values(nutrition).some((value) => value === null)) return { error: "Nutrition values must be numbers" };

  const rawIngredients = Array.isArray(body.ingredients) ? body.ingredients.slice(0, 40) : [];
  const ingredients = [];
  for (const entry of rawIngredients) {
    const ingredientName = str(entry && entry.name, 60);
    if (!ingredientName) continue;
    const qty = num(entry.qty, 0.01, 100000);
    const cost = num(entry.cost, 0, 100000);
    if (qty === null || cost === null || !FOOD_UNITS.includes(entry.unit)) {
      return { error: `Check the quantity, unit and cost of "${ingredientName}"` };
    }
    ingredients.push({ name: ingredientName, qty: round2(qty), unit: entry.unit, cost: round2(cost) });
  }
  if (!ingredients.length) return { error: "Add at least one ingredient" };

  const timeMinutes = num(body.timeMinutes, 1, 600);
  if (timeMinutes === null) return { error: "Cook time must be between 1 and 600 minutes" };

  return {
    food: {
      name,
      description: str(body.description, 300),
      mealTypes,
      timeMinutes: Math.round(timeMinutes),
      nutrition: {
        calories: Math.round(nutrition.calories),
        protein: Math.round(nutrition.protein),
        carbs: Math.round(nutrition.carbs),
        fat: Math.round(nutrition.fat)
      },
      allergens: ALLERGEN_KEYS.filter((key) => Array.isArray(body.allergens) && body.allergens.includes(key)),
      ingredients,
      steps: list(body.steps, 15, 300),
      costPerServing: round2(ingredients.reduce((sum, item) => sum + item.cost, 0)),
      active: body.active !== false
    }
  };
}

export function putImage(buffer, contentType, foodId) {
  return new Promise((resolve, reject) => {
    const stream = getBucket().openUploadStream(`food-${foodId}`, { metadata: { contentType, foodId: String(foodId) } });
    stream.once("error", reject);
    stream.once("finish", () => resolve(stream.id));
    stream.end(buffer);
  });
}

export async function dropImage(imageId) {
  if (!imageId) return;
  try {
    await getBucket().delete(imageId);
  } catch (error) {
    // Already gone: nothing to clean up.
  }
}

export const serveFoodImage = wrap(async (req, res) => {
  const id = toObjectId(req.params.id);
  if (!id) return res.status(404).end();
  const food = await getDb().foods.findOne({ _id: id }, { projection: { imageId: 1, imageType: 1 } });
  if (!food || !food.imageId) return res.status(404).end();

  res.set({
    "Content-Type": food.imageType || "application/octet-stream",
    // The ?v= number in the URL changes when the picture is replaced, so long caching is safe.
    "Cache-Control": "public, max-age=604800, immutable"
  });
  const stream = getBucket().openDownloadStream(new ObjectId(food.imageId));
  stream.once("error", () => {
    if (!res.headersSent) res.status(404).end();
    else res.destroy();
  });
  stream.pipe(res);
  return undefined;
});
