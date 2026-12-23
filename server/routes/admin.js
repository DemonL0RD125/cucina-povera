import { Router } from "express";
import multer from "multer";
import { ObjectId } from "mongodb";
import { getDb } from "../db.js";
import { adminPollRoutes } from "../polls.js";
import { MAX_IMAGE_BYTES, dropImage, putImage, readFood, sniffImage } from "../foods.js";
import { addItem, createMarket, listMarkets, removePrice, savePrice } from "../markets.js";
import { approveReport, rejectReport } from "../pricing.js";
import { UNITS, num, str, toObjectId, wrap } from "../util.js";
import { adminFoodView, ingredientView, recipeView, reportView } from "../views.js";

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_IMAGE_BYTES, files: 1, fields: 5 } });

router.get(
  "/reports",
  wrap(async (req, res) => {
    const { reports } = getDb();
    const docs = await reports.find().sort({ createdAt: -1 }).limit(500).toArray();
    res.json(docs.map(reportView));
  })
);

router.get(
  "/ingredients",
  wrap(async (req, res) => {
    const { ingredients } = getDb();
    const docs = await ingredients.find().sort({ name: 1 }).toArray();
    res.json(docs.map(ingredientView));
  })
);

router.get(
  "/recipes",
  wrap(async (req, res) => {
    const { recipes } = getDb();
    const docs = await recipes.find().sort({ name: 1 }).limit(500).toArray();
    res.json(docs.map(recipeView));
  })
);

router.get(
  "/foods",
  wrap(async (req, res) => {
    const { foods } = getDb();
    const docs = await foods.find().sort({ name: 1 }).limit(1000).toArray();
    res.json(docs.map(adminFoodView));
  })
);

function checkedImage(req) {
  if (!req.file) return { none: true };
  const type = sniffImage(req.file.buffer);
  if (!type) return { error: "The picture must be a JPG, PNG or WebP image" };
  return { buffer: req.file.buffer, type };
}

router.post(
  "/foods",
  upload.single("image"),
  wrap(async (req, res) => {
    const { foods } = getDb();
    const parsed = readFood(req.body && req.body.data);
    if (parsed.error) return res.status(400).json({ error: parsed.error });
    const image = checkedImage(req);
    if (image.error) return res.status(400).json({ error: image.error });

    const _id = new ObjectId();
    const now = new Date();
    const doc = { _id, ...parsed.food, imageId: null, imageType: null, imageVersion: 0, createdAt: now, updatedAt: now, createdBy: req.user.uid };
    if (!image.none) {
      doc.imageId = await putImage(image.buffer, image.type, _id);
      doc.imageType = image.type;
      doc.imageVersion = 1;
    }
    try {
      await foods.insertOne(doc);
    } catch (error) {
      await dropImage(doc.imageId);
      throw error;
    }
    return res.status(201).json(adminFoodView(doc));
  })
);

router.put(
  "/foods/:id",
  upload.single("image"),
  wrap(async (req, res) => {
    const { foods } = getDb();
    const id = toObjectId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid id" });
    const existing = await foods.findOne({ _id: id });
    if (!existing) return res.status(404).json({ error: "Food not found" });
    const parsed = readFood(req.body && req.body.data);
    if (parsed.error) return res.status(400).json({ error: parsed.error });
    const image = checkedImage(req);
    if (image.error) return res.status(400).json({ error: image.error });

    const oldImageId = existing.imageId;
    const set = { ...parsed.food, updatedAt: new Date() };
    if (!image.none) {
      set.imageId = await putImage(image.buffer, image.type, id);
      set.imageType = image.type;
      set.imageVersion = (existing.imageVersion || 0) + 1;
    } else if (req.body && req.body.removeImage === "true") {
      set.imageId = null;
      set.imageType = null;
      set.imageVersion = (existing.imageVersion || 0) + 1;
    }
    const updated = await foods.findOneAndUpdate({ _id: id }, { $set: set }, { returnDocument: "after" });
    if (!updated) {
      await dropImage(set.imageId);
      return res.status(404).json({ error: "Food not found" });
    }
    if (set.imageVersion && oldImageId) await dropImage(oldImageId);
    return res.json(adminFoodView(updated));
  })
);

router.delete(
  "/foods/:id",
  wrap(async (req, res) => {
    const { foods } = getDb();
    const id = toObjectId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid id" });
    const removed = await foods.findOneAndDelete({ _id: id });
    if (!removed) return res.status(404).json({ error: "Food not found" });
    await dropImage(removed.imageId);
    return res.json({ ok: true });
  })
);

async function review(req, res, action) {
  const { reports } = getDb();
  const id = toObjectId(req.params.id);
  if (!id) return res.status(400).json({ error: "Invalid id" });
  const report = await reports.findOne({ _id: id });
  if (!report) return res.status(404).json({ error: "Report not found" });
  if (report.status !== "pending") return res.status(409).json({ error: "Report already reviewed" });

  if (action === "approve") {
    const result = await approveReport(report, req.user.uid);
    if (result.error) return res.status(409).json({ error: result.error });
    if (report.place) await savePrice(report, req.user.uid);
    return res.json({ report: reportView(result.report), ingredient: ingredientView(result.ingredient) });
  }
  const result = await rejectReport(report, req.user.uid);
  if (result.error) return res.status(409).json({ error: result.error });
  return res.json({ report: reportView(result.report) });
}

router.post("/reports/:id/approve", wrap((req, res) => review(req, res, "approve")));
router.post("/reports/:id/reject", wrap((req, res) => review(req, res, "reject")));

function readPriceKey(body) {
  const place = str(body && body.place, 80);
  const item = str(body && body.item, 80);
  const unit = body && UNITS.includes(body.unit) ? body.unit : null;
  return place && item && unit ? { place, item, unit } : null;
}

router.get(
  "/markets",
  wrap(async (req, res) => {
    res.json(await listMarkets({ all: true }));
  })
);

router.post(
  "/markets",
  wrap(async (req, res) => {
    const name = str(req.body && req.body.name, 80);
    if (!name) return res.status(400).json({ error: "Enter a market name" });
    const result = await createMarket(name, req.user.uid);
    if (result.error) return res.status(400).json({ error: result.error });
    if (result.exists) return res.status(409).json({ error: "That market already exists" });
    return res.status(201).json({ ok: true, name });
  })
);

router.post(
  "/markets/item",
  wrap(async (req, res) => {
    const key = readPriceKey(req.body);
    const price = num(req.body && req.body.price, 0.01, 100000);
    if (!key || price === null) return res.status(400).json({ error: "Invalid item" });
    await addItem({ ...key, price }, req.user.uid);
    return res.status(201).json({ ok: true });
  })
);

router.put(
  "/markets/price",
  wrap(async (req, res) => {
    const key = readPriceKey(req.body);
    const price = num(req.body && req.body.price, 0.01, 100000);
    if (!key || price === null) return res.status(400).json({ error: "Invalid price" });
    await savePrice({ ...key, price }, req.user.uid);
    return res.json({ ok: true });
  })
);

router.delete(
  "/markets/price",
  wrap(async (req, res) => {
    const key = readPriceKey(req.body);
    if (!key) return res.status(400).json({ error: "Invalid item" });
    if (!(await removePrice(key, req.user.uid))) return res.status(404).json({ error: "Item not found" });
    return res.json({ ok: true });
  })
);

router.post(
  "/summaries",
  wrap(async (req, res) => {
    const { summaries } = getDb();
    const text = str((req.body || {}).text, 4000);
    if (!text) return res.status(400).json({ error: "Empty summary" });
    const doc = { text, createdBy: req.user.uid, createdAt: new Date() };
    const result = await summaries.insertOne(doc);
    return res.status(201).json({ id: String(result.insertedId), text, createdAt: doc.createdAt });
  })
);

adminPollRoutes(router);

export default router;