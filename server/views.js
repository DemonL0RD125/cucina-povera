export const ingredientView = (doc) => ({
  id: String(doc._id),
  name: doc.name,
  unit: doc.unit,
  price: doc.price,
  previous: doc.previous,
  reports: doc.reports || 0,
  updated: doc.updated
});

export const reportView = (doc) => ({
  id: String(doc._id),
  raw: doc.raw,
  item: doc.item,
  price: doc.price,
  unit: doc.unit,
  place: doc.place || "",
  reporter: doc.reporterName || "User",
  confidence: doc.confidence || 0,
  status: doc.status,
  flag: doc.flag || "",
  createdAt: doc.createdAt
});

export const planView = ({ _id, uid, ...rest }) => ({ id: String(_id), ...rest });

export const recipeView = (doc) => ({
  id: String(doc._id),
  name: doc.name,
  servings: doc.servings || 1,
  cost: doc.cost || 0,
  time: doc.time || 0,
  ingredients: Array.isArray(doc.ingredients) ? doc.ingredients : []
});

const imageUrl = (doc) => (doc.imageId ? `/api/foods/${doc._id}/image?v=${doc.imageVersion || 1}` : "");

export const foodView = (doc) => ({
  id: String(doc._id),
  name: doc.name,
  description: doc.description || "",
  mealTypes: doc.mealTypes || [],
  timeMinutes: doc.timeMinutes || 20,
  nutrition: doc.nutrition || { calories: 0, protein: 0, carbs: 0, fat: 0 },
  allergens: doc.allergens || [],
  ingredients: doc.ingredients || [],
  steps: doc.steps || [],
  costPerServing: doc.costPerServing || 0,
  imageUrl: imageUrl(doc)
});

export const adminFoodView = (doc) => ({
  ...foodView(doc),
  active: doc.active !== false,
  updatedAt: doc.updatedAt || doc.createdAt
});
