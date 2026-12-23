import { GridFSBucket, MongoClient } from "mongodb";

let client;
let cols;
let bucket;

export async function connect(uri, name) {
  client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
  await client.connect();
  const db = client.db(name);
  cols = {
    ingredients: db.collection("ingredients"),
    reports: db.collection("reports"),
    plans: db.collection("plans"),
    summaries: db.collection("summaries"),
    recipes: db.collection("recipes"),
    foods: db.collection("foods"),
    marketPrices: db.collection("marketPrices"),
    markets: db.collection("markets"),
    polls: db.collection("polls")
  };
  bucket = new GridFSBucket(db, { bucketName: "foodImages" });
  await Promise.all([
    cols.ingredients.createIndex({ key: 1 }, { unique: true }),
    cols.ingredients.createIndex({ base: 1 }),
    cols.reports.createIndex({ reporterUid: 1, createdAt: -1 }),
    cols.reports.createIndex({ status: 1, createdAt: -1 }),
    cols.reports.createIndex({ ingredientId: 1, status: 1, reviewedAt: -1 }),
    cols.plans.createIndex({ uid: 1, createdAt: -1 }),
    cols.foods.createIndex({ active: 1, name: 1 }),
    cols.marketPrices.createIndex({ key: 1 }, { unique: true }),
    cols.markets.createIndex({ key: 1 }, { unique: true }),
    cols.polls.createIndex({ key: 1 }, { unique: true, partialFilterExpression: { open: true } })
  ]);
  return cols;
}

export const getDb = () => cols;

export const getBucket = () => bucket;

export const setBucket = (value) => {
  bucket = value;
};

export const setCollections = (value) => {
  cols = value;
};

export async function close() {
  if (client) await client.close();
}