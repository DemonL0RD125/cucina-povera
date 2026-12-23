import { Router } from "express";
import { getDb } from "../db.js";
import { userPollRoutes } from "../polls.js";
import { listMarkets } from "../markets.js";
import { buildFlag, findIngredient } from "../pricing.js";
import { UNITS, list, num, round2, str, strip, toObjectId, wrap } from "../util.js";
import { foodView, ingredientView, planView, reportView } from "../views.js";

const router = Router();

const MAX_PLANS = 50;
const MAX_REPORTS_PER_DAY = 30;
const DURATION_UNITS = ["day", "week", "month", "year"];

function readPlan(body) {
  if (!body || typeof body !== "object") return null;
  const budget = num(body.budget, 1, 1e9);
  const people = num(body.people, 1, 12);
  const days = num(body.days, 1, 36500);
  const mealsPerDay = num(body.mealsPerDay, 1, 3);
  if (budget === null || people === null || days === null || mealsPerDay === null) return null;
  if (!Array.isArray(body.meals) || body.meals.length === 0 || body.meals.length > 500) return null;
  return {
    budget,
    people: Math.round(people),
    days: Math.round(days),
    durationValue: Math.round(num(body.durationValue, 1, 99) ?? 1),
    durationUnit: DURATION_UNITS.includes(body.durationUnit) ? body.durationUnit : "day",
    mealsPerDay: Math.round(mealsPerDay),
    allergies: list(body.allergies, 30, 60),
    allergyKeys: list(body.allergyKeys, 20, 30),
    otherAllergies: list(body.otherAllergies, 30, 60),
    total: num(body.total, 0, 1e12) ?? 0,
    cycleDays: Math.round(num(body.cycleDays, 1, 36500) ?? 1),
    cycleCost: num(body.cycleCost, 0, 1e12) ?? 0,
    summary: str(body.summary, 1000),
    nutritionNote: str(body.nutritionNote, 1000),
    meals: strip(body.meals),
    shopping: strip(Array.isArray(body.shopping) ? body.shopping.slice(0, 500) : [])
  };
}

router.get(
  "/ingredients",
  wrap(async (req, res) => {
    const { ingredients } = getDb();
    const docs = await ingredients.find().sort({ name: 1 }).toArray();
    res.json(docs.map(ingredientView));
  })
);

router.get(
  "/markets",
  wrap(async (req, res) => {
    res.json(await listMarkets());
  })
);

router.get(
  "/foods",
  wrap(async (req, res) => {
    const { foods } = getDb();
    const docs = await foods.find({ active: { $ne: false } }).sort({ name: 1 }).limit(1000).toArray();
    res.json(docs.map(foodView));
  })
);

router.get(
  "/plans",
  wrap(async (req, res) => {
    const { plans } = getDb();
    const docs = await plans.find({ uid: req.user.uid }).sort({ createdAt: -1 }).limit(MAX_PLANS).toArray();
    res.json(docs.map(planView));
  })
);

router.post(
  "/plans",
  wrap(async (req, res) => {
    const { plans } = getDb();
    const plan = readPlan(req.body);
    if (!plan) return res.status(400).json({ error: "Invalid plan" });
    const count = await plans.countDocuments({ uid: req.user.uid });
    if (count >= MAX_PLANS) {
      return res.status(400).json({ error: `You can keep up to ${MAX_PLANS} saved plans. Delete one first.` });
    }
    const doc = { ...plan, uid: req.user.uid, createdAt: new Date() };
    const result = await plans.insertOne(doc);
    return res.status(201).json(planView({ ...doc, _id: result.insertedId }));
  })
);

router.delete(
  "/plans/:id",
  wrap(async (req, res) => {
    const { plans } = getDb();
    const id = toObjectId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid id" });
    const result = await plans.deleteOne({ _id: id, uid: req.user.uid });
    if (!result.deletedCount) return res.status(404).json({ error: "Plan not found" });
    return res.json({ ok: true });
  })
);

router.get(
  "/reports/mine",
  wrap(async (req, res) => {
    const { reports } = getDb();
    const docs = await reports.find({ reporterUid: req.user.uid }).sort({ createdAt: -1 }).limit(100).toArray();
    res.json(docs.map(reportView));
  })
);

router.post(
  "/reports",
  wrap(async (req, res) => {
    const { reports } = getDb();
    const body = req.body || {};
    const item = str(body.item, 80);
    const price = num(body.price, 0.01, 100000);
    const unit = UNITS.includes(body.unit) ? body.unit : null;
    if (!item || price === null || !unit) return res.status(400).json({ error: "Invalid report" });

    const since = new Date(Date.now() - 86400000);
    const recent = await reports.countDocuments({ reporterUid: req.user.uid, createdAt: { $gte: since } });
    if (recent >= MAX_REPORTS_PER_DAY) {
      return res.status(429).json({ error: "Daily report limit reached. Try again tomorrow." });
    }

    const rounded = round2(price);
    const ingredient = await findIngredient(item);
    const doc = {
      raw: str(body.raw, 300) || `${item} ${rounded}/${unit}`,
      item,
      price: rounded,
      unit,
      place: str(body.place, 80),
      confidence: Math.min(1, Math.max(0, Number(body.confidence) || 0)),
      status: "pending",
      flag: buildFlag(ingredient, { price: rounded, unit }),
      reporterUid: req.user.uid,
      reporterName: str(req.user.name, 80),
      ingredientId: null,
      createdAt: new Date()
    };
    const result = await reports.insertOne(doc);
    return res.status(201).json(reportView({ ...doc, _id: result.insertedId }));
  })
);

userPollRoutes(router);

export default router;