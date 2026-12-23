import { getDb } from "./db.js";
import { marketKey, savePrice } from "./markets.js";
import { num, round2, str, toObjectId, wrap } from "./util.js";

export const MIN_VOTES = 5;
const CHOICES = ["up", "down", "correct"];
const DAY = 86400000;

const isOpen = (poll) => poll.open && poll.expiresAt > new Date();
const fail = (res, status, error) => res.status(status).json({ error });

function view(poll, uid) {
  const counts = { up: 0, down: 0, correct: 0 };
  poll.votes.forEach(({ choice }) => { counts[choice] += 1; });
  const { place, item, unit, price, seen, expiresAt } = poll;
  return {
    id: String(poll._id), place, item, unit, price, seen, expiresAt, counts,
    total: poll.votes.length,
    open: isOpen(poll),
    mine: poll.creatorUid === uid,
    myVote: poll.votes.find((vote) => vote.uid === uid)?.choice || null
  };
}

async function load(req) {
  const id = toObjectId(req.params.id);
  return id ? getDb().polls.findOne({ _id: id }) : null;
}

export function userPollRoutes(router) {
  router.get("/polls", wrap(async (req, res) => {
    const filter = { open: true, expiresAt: { $gt: new Date() } };
    const place = str(req.query.place, 80);
    if (place) filter.place = place;
    const docs = await getDb().polls.find(filter).limit(500).toArray();
    res.json(docs.map((poll) => view(poll, req.user.uid)));
  }));

  router.get("/polls/:id", wrap(async (req, res) => {
    const poll = await load(req);
    if (!poll) return fail(res, 404, "Poll not found");
    return res.json(view(poll, req.user.uid));
  }));

  router.post("/polls", wrap(async (req, res) => {
    const { polls, marketPrices } = getDb();
    const body = req.body || {};
    const days = [1, 2].includes(body.days) ? body.days : null;
    const hasSeen = body.seen !== undefined && body.seen !== null && body.seen !== "";
    const seen = hasSeen ? num(body.seen, 0.01, 100000) : null;
    if (!days || (hasSeen && seen === null)) return fail(res, 400, "Invalid poll");

    const key = marketKey(str(body.place, 80), str(body.item, 80), str(body.unit, 10));
    const row = await marketPrices.findOne({ key, deleted: false });
    if (!row || row.price === null) return fail(res, 404, "Item not found in this market");

    const now = new Date();
    await polls.updateMany({ key, open: true, expiresAt: { $lte: now } }, { $set: { open: false } });
    const doc = {
      key, place: row.place, item: row.item, unit: row.unit, price: row.price,
      seen: seen === null ? null : round2(seen),
      creatorUid: req.user.uid, createdAt: now, expiresAt: new Date(now.getTime() + days * DAY),
      open: true, resolved: null, votes: []
    };
    try {
      const result = await polls.insertOne(doc);
      return res.status(201).json(view({ ...doc, _id: result.insertedId }, req.user.uid));
    } catch (error) {
      if (error.code === 11000) return fail(res, 409, "A poll is already open for this item");
      throw error;
    }
  }));

  router.post("/polls/:id/vote", wrap(async (req, res) => {
    const choice = req.body?.choice;
    if (!CHOICES.includes(choice)) return fail(res, 400, "Invalid vote");
    const poll = await load(req);
    if (!poll) return fail(res, 404, "Poll not found");
    const result = await getDb().polls.updateOne(
      { _id: poll._id, open: true, expiresAt: { $gt: new Date() }, "votes.uid": { $ne: req.user.uid } },
      { $push: { votes: { uid: req.user.uid, choice } } }
    );
    if (!result.matchedCount) return fail(res, 409, "You already voted or the poll is closed");
    return res.json(view(await load(req), req.user.uid));
  }));

  router.post("/polls/:id/close", wrap(async (req, res) => {
    const poll = await load(req);
    if (!poll) return fail(res, 404, "Poll not found");
    if (poll.creatorUid !== req.user.uid) return fail(res, 403, "Only the creator can close this poll");
    await getDb().polls.updateOne({ _id: poll._id }, { $set: { open: false } });
    return res.json(view(await load(req), req.user.uid));
  }));
}

export function adminPollRoutes(router) {
  router.get("/polls", wrap(async (req, res) => {
    const docs = await getDb().polls
      .find({ resolved: null, [`votes.${MIN_VOTES - 1}`]: { $exists: true }, $or: [{ open: false }, { expiresAt: { $lte: new Date() } }] })
      .sort({ expiresAt: -1 }).limit(200).toArray();
    res.json(docs.map((poll) => view(poll, req.user.uid)));
  }));

  router.post("/polls/:id/resolve", wrap(async (req, res) => {
    const { polls, marketPrices } = getDb();
    const action = req.body?.action;
    const price = num(req.body?.price, 0.01, 100000);
    if (!["update", "dismiss"].includes(action) || (action === "update" && price === null)) return fail(res, 400, "Enter a valid price");
    const poll = await load(req);
    if (!poll) return fail(res, 404, "Poll not found");
    if (isOpen(poll) || poll.votes.length < MIN_VOTES) return fail(res, 409, "Poll is not ready for review");
    if (action === "update" && !(await marketPrices.findOne({ key: poll.key, deleted: false }))) {
      return fail(res, 409, "This item was removed. Dismiss the poll.");
    }
    const claim = await polls.updateOne({ _id: poll._id, resolved: null }, { $set: { resolved: action, open: false, resolvedAt: new Date() } });
    if (!claim.matchedCount) return fail(res, 409, "Poll already reviewed");
    if (action === "update") await savePrice({ place: poll.place, item: poll.item, unit: poll.unit, price }, req.user.uid);
    return res.json({ ok: true });
  }));
}