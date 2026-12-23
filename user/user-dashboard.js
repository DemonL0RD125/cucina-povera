import {
  auth,
  googleProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  getModel,
  BACKEND_URL
} from "../firebase-config.js";

const demoMode = !BACKEND_URL;

const peso = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP", maximumFractionDigits: 0 });
const pesoExact = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" });
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const esc = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[char]));

const num = (value, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
};

const hoursAgo = (hours) => new Date(Date.now() - hours * 3600000).toISOString();

const ICON_CHEVRON = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.600 16.600 13.200 12 8.600 7.400 10 6l6 6-6 6z"/></svg>`;
const ICON_WARN = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z"/></svg>`;

const UNIT_DAYS = { day: 1, week: 7, month: 30, year: 365 };
const MAX_DAYS = 36500;
const MIN_PER_PERSON_MEAL = 10;
const KCAL_TARGET = 2000;

const SLOT_NAMES = {
  1: ["Meal"],
  2: ["Lunch", "Dinner"],
  3: ["Breakfast", "Lunch", "Dinner"]
};

const ALLERGENS = {
  peanut: { label: "Peanuts", words: ["peanut", "mani", "groundnut"] },
  treenut: { label: "Tree nuts", words: ["almond", "cashew", "kasuy", "walnut", "pili", "pistachio", "hazelnut"] },
  shellfish: {
    label: "Shellfish",
    words: ["shrimp", "hipon", "crab", "alimango", "alimasag", "tahong", "mussel", "talaba", "oyster", "squid", "pusit", "clam", "halaan", "lobster"]
  },
  fish: {
    label: "Fish",
    words: ["fish", "isda", "bangus", "tilapia", "galunggong", "sardinas", "sardine", "tuna", "tuyo", "dilis", "tinapa", "bagoong", "patis"]
  },
  egg: { label: "Eggs", words: ["egg", "itlog"] },
  dairy: { label: "Milk or dairy", words: ["milk", "gatas", "cheese", "keso", "butter", "mantikilya", "yogurt", "cream"] },
  soy: { label: "Soy", words: ["soy", "toyo", "tokwa", "tofu", "taho", "tausi"] },
  wheat: { label: "Wheat or gluten", words: ["wheat", "flour", "harina", "pancit", "noodle", "bread", "pandesal", "tinapay", "pasta", "macaroni"] }
};

const demoCatalog = {
  ingredients: [
    { id: "i1", name: "Bigas (well-milled)", unit: "kg", price: 52, previous: 50, updated: hoursAgo(5) },
    { id: "i2", name: "Itlog (medium)", unit: "piece", price: 9, previous: 8, updated: hoursAgo(8) },
    { id: "i3", name: "Kamatis", unit: "kg", price: 80, previous: 100, updated: hoursAgo(20) },
    { id: "i4", name: "Sibuyas (pula)", unit: "kg", price: 120, previous: 110, updated: hoursAgo(12) },
    { id: "i5", name: "Bawang", unit: "kg", price: 140, previous: 150, updated: hoursAgo(30) },
    { id: "i6", name: "Manok (whole)", unit: "kg", price: 190, previous: 185, updated: hoursAgo(6) },
    { id: "i7", name: "Baboy (liempo)", unit: "kg", price: 320, previous: 310, updated: hoursAgo(18) },
    { id: "i8", name: "Repolyo", unit: "kg", price: 70, previous: 90, updated: hoursAgo(26) },
    { id: "i9", name: "Sardinas", unit: "can", price: 24, previous: 23, updated: hoursAgo(4) },
    { id: "i10", name: "Kangkong", unit: "bundle", price: 15, previous: 15, updated: hoursAgo(40) },
    { id: "i11", name: "Talong", unit: "kg", price: 90, previous: 80, updated: hoursAgo(15) }
  ]
};

const demoFoods = [
  {
    id: "f1", name: "Arroz Caldo", description: "Warm ginger rice porridge with chicken.", mealTypes: ["breakfast", "dinner"], timeMinutes: 35,
    nutrition: { calories: 420, protein: 24, carbs: 58, fat: 9 }, allergens: [], imageUrl: "",
    ingredients: [
      { name: "Bigas (well-milled)", qty: 80, unit: "g", cost: 4.2 }, { name: "Manok (whole)", qty: 100, unit: "g", cost: 19 },
      { name: "Luya", qty: 10, unit: "g", cost: 2 }, { name: "Bawang", qty: 10, unit: "g", cost: 1.4 }
    ],
    steps: ["Saute garlic and ginger.", "Add chicken and rice, then water.", "Simmer until thick."]
  },
  {
    id: "f2", name: "Tortang Talong", description: "Grilled eggplant fried in beaten egg.", mealTypes: ["breakfast", "lunch"], timeMinutes: 20,
    nutrition: { calories: 310, protein: 14, carbs: 22, fat: 18 }, allergens: ["egg"], imageUrl: "",
    ingredients: [{ name: "Talong", qty: 200, unit: "g", cost: 18 }, { name: "Itlog (medium)", qty: 2, unit: "piece", cost: 18 }, { name: "Bigas (well-milled)", qty: 90, unit: "g", cost: 4.7 }],
    steps: ["Grill the eggplant and peel it.", "Dip in beaten egg.", "Fry until golden."]
  },
  {
    id: "f3", name: "Ginisang Repolyo", description: "Sauteed cabbage with garlic and tomato.", mealTypes: ["lunch", "dinner"], timeMinutes: 15,
    nutrition: { calories: 280, protein: 7, carbs: 52, fat: 5 }, allergens: [], imageUrl: "",
    ingredients: [{ name: "Repolyo", qty: 200, unit: "g", cost: 14 }, { name: "Kamatis", qty: 60, unit: "g", cost: 4.8 }, { name: "Bigas (well-milled)", qty: 120, unit: "g", cost: 6.2 }],
    steps: ["Saute garlic and tomato.", "Add cabbage and cook until just tender."]
  },
  {
    id: "f4", name: "Adobong Manok", description: "Chicken simmered in soy sauce and vinegar.", mealTypes: ["lunch", "dinner"], timeMinutes: 45,
    nutrition: { calories: 560, protein: 34, carbs: 62, fat: 18 }, allergens: ["soy"], imageUrl: "",
    ingredients: [{ name: "Manok (whole)", qty: 180, unit: "g", cost: 34.2 }, { name: "Toyo", qty: 30, unit: "ml", cost: 2.4 }, { name: "Bigas (well-milled)", qty: 120, unit: "g", cost: 6.2 }],
    steps: ["Marinate chicken in soy sauce and garlic.", "Simmer with vinegar until tender."]
  },
  {
    id: "f5", name: "Sardinas with Egg", description: "Canned sardines sauteed with onion and scrambled egg.", mealTypes: ["breakfast"], timeMinutes: 10,
    nutrition: { calories: 390, protein: 22, carbs: 50, fat: 12 }, allergens: ["fish", "egg"], imageUrl: "",
    ingredients: [{ name: "Sardinas", qty: 0.5, unit: "can", cost: 12 }, { name: "Itlog (medium)", qty: 1, unit: "piece", cost: 9 }, { name: "Bigas (well-milled)", qty: 100, unit: "g", cost: 5.2 }],
    steps: ["Saute onion, add sardines.", "Stir in beaten egg until set."]
  }
];

const demoMarkets = [
  { name: "Himamaylan New Market", items: [
    { item: "Pork (liempo)", price: 340, unit: "kg" },
    { item: "Chicken (whole)", price: 190, unit: "kg" },
    { item: "Bangus", price: 220, unit: "kg" }
  ] },
  { name: "Carbon Market", items: [
    { item: "Pork (liempo)", price: 360, unit: "kg" },
    { item: "Eggs", price: 9, unit: "piece" }
  ] }
];

// Markets always offered when reporting. Edit this list to match your area.
const MARKET_NAMES = ["Himamaylan New Market", "Carbon Market"];

function marketValue() {
  const picked = $("#pPlace").value;
  return (picked === "__other" ? $("#pPlaceOther").value : picked).trim();
}

function syncOtherMarket() {
  const other = $("#pPlace").value === "__other";
  $("#pPlaceOther").hidden = !other;
  if (!other) $("#pPlaceOther").value = "";
  return other;
}

function fillMarketSelect() {
  const names = [...new Set([...MARKET_NAMES, ...state.markets.map((entry) => entry.name)])].sort();
  $("#pPlace").innerHTML = `<option value="">Select a market</option>` +
    names.map((name) => `<option value="${esc(name)}">${esc(name)}</option>`).join("") + `<option value="__other">Others</option>`;
  syncOtherMarket();
}

const state = {
  user: null,
  ingredients: [],
  foods: [],
  plan: null,
  planInput: null,
  saved: [],
  myReports: [],
  markets: [],
  market: null,
  parsed: null,
  view: "form",
  activeMeal: null,
  generating: false,
  runId: 0,
  activeDay: 1,
  bought: new Set()
};

const store = {
  read(key) {
    try {
      return JSON.parse(localStorage.getItem(key)) || [];
    } catch (error) {
      return [];
    }
  },
  write(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      return;
    }
  }
};

async function call(path, method = "GET", body) {
  const token = await auth.currentUser.getIdToken();
  const response = await fetch(`${BACKEND_URL}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json"
    },
    body: body ? JSON.stringify(body) : undefined
  });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new Error((data && data.error) || `Request failed (${response.status})`);
  }
  return response.json();
}

const plansKey = () => `cp_plans_${state.user.uid}`;
const reportsKey = () => `cp_reports_${state.user.uid}`;

const api = {
  async catalog() {
    if (demoMode) return structuredClone(demoCatalog);
    const ingredients = await call("/api/ingredients");
    return { ingredients };
  },

  async markets() {
    if (demoMode) return structuredClone(demoMarkets);
    return call("/api/markets");
  },

  async foods() {
    if (demoMode) return structuredClone(demoFoods);
    return call("/api/foods");
  },

  async listPlans() {
    if (demoMode) return store.read(plansKey());
    return call("/api/plans");
  },

  async savePlan(plan) {
    if (!demoMode) return call("/api/plans", "POST", plan);
    const plans = store.read(plansKey());
    plans.unshift({ ...plan, id: `p${Date.now()}`, createdAt: new Date().toISOString() });
    store.write(plansKey(), plans);
    return plan;
  },

  async deletePlan(id) {
    if (!demoMode) return call(`/api/plans/${id}`, "DELETE");
    store.write(plansKey(), store.read(plansKey()).filter((plan) => plan.id !== id));
    return null;
  },

  async listReports() {
    if (demoMode) return store.read(reportsKey());
    return call("/api/reports/mine");
  },

  async sendReport(report) {
    if (!demoMode) return call("/api/reports", "POST", report);
    const reports = store.read(reportsKey());
    reports.unshift({ ...report, id: `r${Date.now()}`, status: "pending", createdAt: new Date().toISOString() });
    store.write(reportsKey(), reports);
    return report;
  }
};

function changePct(item) {
  if (!item.previous) return 0;
  return ((item.price - item.previous) / item.previous) * 100;
}

function signed(value) {
  const rounded = Math.round(value * 10) / 10;
  return `${rounded > 0 ? "+" : ""}${rounded}%`;
}

function direction(value) {
  if (value > 0.05) return "up";
  if (value < -0.05) return "down";
  return "flat";
}

function timeAgo(iso) {
  const minutes = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

function confidenceClass(value) {
  if (value >= 0.8) return "high";
  if (value >= 0.6) return "mid";
  return "low";
}

function plural(count, word) {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

function peopleLabel(count) {
  return count === 1 ? "1 person" : `${count} people`;
}

function durationLabel(value, unit) {
  return plural(value, unit);
}

let toastTimer;
function toast(message, type = "") {
  const element = $("#toast");
  element.textContent = message;
  element.className = `toast show ${type}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => element.classList.remove("show"), 3200);
}

function showScreen(name) {
  $("#loadingScreen").hidden = name !== "loading";
  $("#authScreen").hidden = name !== "auth";
  $("#app").hidden = name !== "app";
}

function setBusy(button, busy, label) {
  button.disabled = busy;
  if (label) button.textContent = label;
}

function setPage(name) {
  $$(".page").forEach((page) => page.classList.toggle("active", page.id === `page-${name}`));
  $$(".nav-btn").forEach((item) => {
    const active = item.dataset.page === name;
    item.classList.toggle("active", active);
    if (active) item.setAttribute("aria-current", "page");
    else item.removeAttribute("aria-current");
  });
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderUser(user) {
  const name = user.displayName || user.email || "You";
  $("#userName").textContent = name;
  const avatar = $("#userAvatar");
  avatar.textContent = "";
  if (user.photoURL) {
    const image = document.createElement("img");
    image.src = user.photoURL;
    image.alt = "";
    image.referrerPolicy = "no-referrer";
    avatar.appendChild(image);
  } else {
    avatar.textContent = name.charAt(0).toUpperCase();
  }
}

const PLAN_VIEWS = { form: "#planFormView", result: "#planResultView", detail: "#planDetailView" };

function applyView(name, index) {
  state.view = name;
  state.activeMeal = name === "detail" ? index : null;
  Object.entries(PLAN_VIEWS).forEach(([key, selector]) => {
    $(selector).hidden = key !== name;
  });
  if (name === "detail") renderDetail(index);
  window.scrollTo({ top: 0 });
}

function goView(name, index) {
  applyView(name, index);
  history.pushState({ view: name, index }, "");
}

function goBack() {
  const current = history.state && history.state.view;
  if (current && current !== "form") {
    history.back();
    return;
  }
  applyView(state.view === "detail" ? "result" : "form");
}

window.addEventListener("popstate", (event) => {
  const next = event.state || { view: "form" };
  const needsPlan = next.view === "detail" || (next.view === "result" && !state.generating);
  if (needsPlan && !state.plan) {
    applyView("form");
    return;
  }
  applyView(next.view, next.index);
});

function readPlanInput() {
  const durationValue = Math.min(99, Math.max(1, Math.round(Number($("#durationValue").value)) || 1));
  const durationUnit = $("#durationUnit").value;
  const totalDays = Math.min(MAX_DAYS, durationValue * UNIT_DAYS[durationUnit]);
  const allergyKeys = $$("#allergyChips input:checked").map((input) => input.value);
  const otherAllergies = $("#allergyOther")
    .value.split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter((entry) => entry.length >= 2);
  return {
    budget: Number($("#budget").value),
    people: Math.min(12, Math.max(1, Math.round(Number($("#people").value)) || 1)),
    mealsPerDay: Number(($("input[name='mealsPerDay']:checked") || { value: 3 }).value),
    durationValue,
    durationUnit,
    totalDays,
    allergyKeys,
    otherAllergies
  };
}

function allergyNames(input) {
  return [...input.allergyKeys.map((key) => ALLERGENS[key].label), ...input.otherAllergies];
}

function cleanForMatch(text) {
  return text
    .toLowerCase()
    .replace(/eggplant|coconut milk|gata|butternut/g, " ");
}

function findFlags(meal, input) {
  const fullText = ([meal.name, ...meal.ingredients.map((item) => item.name)].join(" | "));
  const flags = [];
  const text = cleanForMatch(fullText);
  input.allergyKeys.forEach((key) => {
    const hit = ALLERGENS[key].words.some((word) => new RegExp(`\\b${word}`, "i").test(text));
    if (hit) flags.push(ALLERGENS[key].label);
  });
  input.otherAllergies.forEach((word) => {
    if (fullText.toLowerCase().includes(word)) flags.push(word);
  });
  return flags;
}

function mealCost(meal) {
  const sum = meal.ingredients.reduce((total, item) => total + item.cost, 0);
  return sum > 0 ? sum : meal.cost;
}

function formatAmount(qty, unit) {
  let value = qty;
  let label = unit;
  if (unit === "g" && value >= 1000) {
    value /= 1000;
    label = "kg";
  } else if (unit === "ml" && value >= 1000) {
    value /= 1000;
    label = "L";
  }
  const rounded = value >= 10 ? Math.round(value) : Math.round(value * 10) / 10;
  return `${rounded} ${label}`;
}

const imageSrc = (path) => (path ? `${BACKEND_URL || ""}${path}` : "");

// Turns one catalog food into a plan meal for this many people.
function mealFromFood(food, input, day, slot) {
  const ingredients = food.ingredients.map((item) => ({
    name: item.name,
    amount: formatAmount(item.qty * input.people, item.unit),
    cost: Math.round(item.cost * input.people * 100) / 100
  }));
  const meal = {
    day,
    slot,
    foodId: food.id,
    name: food.name,
    description: food.description || "",
    image: food.imageUrl || "",
    time: food.timeMinutes || 20,
    cost: 0,
    nutrition: { ...food.nutrition },
    ingredients,
    steps: [...(food.steps || [])]
  };
  meal.cost = Math.round(mealCost(meal) * 100) / 100;
  meal.flags = findFlags(meal, input);
  return meal;
}

// Foods the person can safely be offered: tagged allergens and typed-in allergy words are removed.
function eligibleFoods(input) {
  return state.foods.filter((food) => {
    if (food.allergens.some((key) => input.allergyKeys.includes(key))) return false;
    const probe = { name: food.name, ingredients: food.ingredients };
    return !findFlags(probe, input).length;
  });
}

function buildPlan(raw, input, candidates) {
  const cycleDays = Math.min(7, input.totalDays);
  const slots = SLOT_NAMES[input.mealsPerDay];
  const byId = new Map(candidates.map((food) => [food.id, food]));
  const picks = new Map();

  (Array.isArray(raw && raw.picks) ? raw.picks : []).forEach((pick) => {
    const day = Math.round(num(pick && pick.day, 0));
    const slot = slots.find((name) => name.toLowerCase() === String((pick && pick.slot) || "").toLowerCase());
    const food = byId.get(String((pick && pick.foodId) || ""));
    if (day >= 1 && day <= cycleDays && slot && food && !picks.has(`${day}|${slot}`)) picks.set(`${day}|${slot}`, food);
  });

  // The AI may skip or invent a slot. Fill each gap with the cheapest fitting food so the plan is always complete.
  const used = new Set([...picks.values()].map((food) => food.id));
  for (let day = 1; day <= cycleDays; day += 1) {
    slots.forEach((slot) => {
      if (picks.has(`${day}|${slot}`)) return;
      const fits = candidates.filter((food) => food.mealTypes.includes(slot.toLowerCase()) || input.mealsPerDay === 1);
      const pool = (fits.length ? fits : candidates).slice().sort((a, b) => {
        const repeat = Number(used.has(a.id)) - Number(used.has(b.id));
        return repeat || a.costPerServing - b.costPerServing;
      });
      picks.set(`${day}|${slot}`, pool[0]);
      used.add(pool[0].id);
    });
  }

  const meals = [];
  for (let day = 1; day <= cycleDays; day += 1) {
    slots.forEach((slot) => meals.push(mealFromFood(picks.get(`${day}|${slot}`), input, day, slot)));
  }

  const cycleCost = meals.reduce((sum, meal) => sum + meal.cost, 0);
  const projectedTotal = (cycleCost / cycleDays) * input.totalDays;

  const lines = new Map();
  meals.forEach((meal) => {
    meal.ingredients.forEach((item) => {
      const key = item.name.toLowerCase();
      const line = lines.get(key) || { name: item.name, uses: 0, cost: 0 };
      line.uses += 1;
      line.cost += item.cost;
      lines.set(key, line);
    });
  });
  const shopping = [...lines.values()].sort((a, b) => b.cost - a.cost);

  return {
    summary: String(raw.summary || "").trim(),
    nutritionNote: String(raw.nutritionNote || "").trim(),
    meals,
    shopping,
    cycleDays,
    cycleCost,
    total: projectedTotal
  };
}

function dailyNutrition(plan) {
  const days = plan.cycleDays || 1;
  const sum = plan.meals.reduce(
    (acc, meal) => ({
      calories: acc.calories + meal.nutrition.calories,
      protein: acc.protein + meal.nutrition.protein,
      carbs: acc.carbs + meal.nutrition.carbs,
      fat: acc.fat + meal.nutrition.fat
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 }
  );
  return {
    calories: Math.round(sum.calories / days),
    protein: Math.round(sum.protein / days),
    carbs: Math.round(sum.carbs / days),
    fat: Math.round(sum.fat / days)
  };
}

function setResultMode(mode, message) {
  $("#planLoading").hidden = mode !== "loading";
  $("#planReady").hidden = mode !== "ready";
  const warning = $("#planWarning");
  warning.hidden = mode !== "error";
  warning.className = "notice danger";
  if (mode === "error") warning.textContent = message;
}

function resetPlanView() {
  state.activeDay = 1;
  state.bought = new Set();
}

function renderSummary() {
  const input = state.planInput;
  const plan = state.plan;
  const over = Math.max(0, Math.round(plan.total - input.budget));
  const left = over ? -over : Math.max(0, input.budget - plan.total);
  const used = Math.round((plan.total / input.budget) * 100);
  const cap = over ? (input.budget / plan.total) * 100 : 100;

  $("#planTitle").textContent = `${durationLabel(input.durationValue, input.durationUnit)} for ${peopleLabel(input.people)}`;
  $("#rMealsPill").textContent = `${plan.meals.length} meals${input.totalDays > plan.cycleDays ? `, ${plan.cycleDays}-day menu` : ""}`;
  $("#rBudget").textContent = peso.format(input.budget);
  $("#rTotal").textContent = peso.format(plan.total);
  $("#rLeftLabel").textContent = left >= 0 ? "Left over" : "Over budget";
  const leftNode = $("#rLeft");
  leftNode.textContent = peso.format(Math.abs(left));
  leftNode.className = left >= 0 ? "good" : "bad";
  const bar = $("#budgetBar");
  bar.style.width = `${Math.min(100, used)}%`;
  bar.style.setProperty("--cap", `${cap}%`);
  bar.className = over ? "over" : "";
  const mark = $("#budgetMark");
  mark.hidden = !over;
  mark.style.left = `${cap}%`;
  const usedText = over
    ? `${used}% of your budget, ${peso.format(over)} over`
    : `${Math.min(100, used)}% of your budget used`;
  $("#budgetPct").textContent = usedText;
  bar.parentElement.setAttribute("aria-label", usedText);

  const cycleNote = $("#cycleNote");
  if (input.totalDays > plan.cycleDays) {
    cycleNote.hidden = false;
    cycleNote.textContent = `This ${plan.cycleDays}-day menu repeats for ${durationLabel(input.durationValue, input.durationUnit)}. Total cost is projected from one cycle at ${peso.format(plan.cycleCost)}.`;
  } else {
    cycleNote.hidden = true;
  }

  const flagged = plan.meals.filter((meal) => meal.flags.length);
  const flagNotice = $("#flagNotice");
  flagNotice.hidden = !flagged.length;
  flagNotice.className = "notice";
  if (flagged.length) {
    flagNotice.innerHTML = `${ICON_WARN}<span>${plural(flagged.length, "meal")} may contain something you are allergic to. They are marked below. Swap them or check the ingredients before cooking.</span>`;
  } else if (left < 0) {
    flagNotice.hidden = false;
    flagNotice.classList.add("soft");
    flagNotice.innerHTML = findSwap(plan.meals, input, eligibleFoods(input))
      ? `${ICON_WARN}<span>Swap in cheaper meals to get closer to your budget.</span><button class="btn dark" type="button" data-action="cheaper">Find cheaper meals</button>`
      : `${ICON_WARN}<span>No cheaper meals available. Raise your budget to ${peso.format(plan.total)} or plan fewer days.</span>`;
  }
}

function findSwap(meals, input, candidates) {
  const uses = new Map();
  meals.forEach((meal) => uses.set(meal.foodId, (uses.get(meal.foodId) || 0) + 1));
  let best = null;
  meals.forEach((current, index) => {
    candidates.forEach((food) => {
      if (input.mealsPerDay !== 1 && !food.mealTypes.includes(current.slot.toLowerCase())) return;
      const meal = mealFromFood(food, input, current.day, current.slot);
      const saving = current.cost - meal.cost;
      if (saving <= 0.005) return;
      const count = uses.get(food.id) || 0;
      if (!best || count < best.count || (count === best.count && saving > best.saving)) {
        best = { index, meal, count, saving };
      }
    });
  });
  return best;
}

function lowerCost() {
  const input = state.planInput;
  const candidates = eligibleFoods(input);
  const meals = [...state.plan.meals];
  const limit = (input.budget / input.totalDays) * state.plan.cycleDays;
  const cost = () => meals.reduce((sum, meal) => sum + meal.cost, 0);
  let swap = findSwap(meals, input, candidates);
  while (swap && cost() > limit) {
    meals[swap.index] = swap.meal;
    swap = findSwap(meals, input, candidates);
  }
  state.plan = buildPlan(
    {
      summary: "Cheaper meals were swapped in to lower the cost.",
      picks: meals.map(({ day, slot, foodId }) => ({ day, slot, foodId }))
    },
    input,
    candidates
  );
  state.bought = new Set();
  renderPlan();
  toast(state.plan.total - input.budget < 0.5 ? "Your plan now fits the budget" : "Cost lowered, but still over budget");
}

function renderMeals() {
  const plan = state.plan;
  const days = [...new Set(plan.meals.map((meal) => meal.day))].sort((a, b) => a - b);
  if (!days.includes(state.activeDay)) state.activeDay = days[0];

  const tabs = $("#dayTabs");
  tabs.hidden = days.length < 2;
  tabs.innerHTML = days
    .map(
      (day) =>
        `<button class="day-tab${day === state.activeDay ? " active" : ""}" type="button" role="tab" aria-selected="${day === state.activeDay}" data-day="${day}">Day ${day}</button>`
    )
    .join("");

  $("#mealList").innerHTML = `<div class="card-grid">${plan.meals
    .map((meal, index) => ({ meal, index }))
    .filter(({ meal }) => meal.day === state.activeDay)
    .map(({ meal, index }) => mealCardHtml(meal, index))
    .join("")}</div>`;
}

function renderShopping() {
  const plan = state.plan;
  $("#shopTotal").textContent = `Total ${pesoExact.format(plan.cycleCost)}`;
  $("#shopList").innerHTML = plan.shopping
    .map((line) => {
      const key = line.name.toLowerCase();
      const done = state.bought.has(key);
      return `<li class="shop-item${done ? " done" : ""}">
        <label>
          <input type="checkbox" data-key="${esc(key)}"${done ? " checked" : ""}>
          <span class="check" aria-hidden="true"></span>
          <span class="shop-name"><strong>${esc(line.name)}</strong><small>Used in ${plural(line.uses || 1, "meal")}</small></span>
          <span class="shop-cost">${pesoExact.format(line.cost)}</span>
        </label>
      </li>`;
    })
    .join("");
  updateShopProgress();
}

function updateShopProgress() {
  $("#shopProgress").textContent = `${state.bought.size} of ${state.plan.shopping.length} bought`;
}

function renderPlan() {
  setResultMode("ready");
  renderSummary();
  renderMeals();
  renderNutrition(state.plan);
  renderShopping();
}

function mealCardHtml(meal, index) {
  const flag = meal.flags.length
    ? `<span class="flag-tag">${ICON_WARN}Check: ${esc(meal.flags.join(", "))}</span>`
    : "";
  const picture = meal.image ? `<img class="meal-img" loading="lazy" alt="" src="${esc(imageSrc(meal.image))}">` : "";
  return `<button class="meal-card${meal.flags.length ? " flagged" : ""}" type="button" data-index="${index}" aria-label="${esc(meal.name)}, see ingredients">
    ${picture}
    <div class="meal-card-top">
      <span class="slot">${esc(meal.slot)}</span>
      <span class="cost">${peso.format(meal.cost)}</span>
    </div>
    <h5>${esc(meal.name)}</h5>
    <p>${esc(meal.description)}</p>
    <div class="meal-meta">
      <span>${meal.time} min</span>
      <span>${meal.nutrition.calories} kcal</span>
      <span class="tag">${meal.nutrition.protein} g protein</span>
    </div>
    ${flag}
    <span class="card-cta">See ingredients ${ICON_CHEVRON}</span>
  </button>`;
}

function renderNutrition(plan) {
  const daily = dailyNutrition(plan);
  const pKcal = daily.protein * 4;
  const cKcal = daily.carbs * 4;
  const fKcal = daily.fat * 9;
  const total = pKcal + cKcal + fKcal || 1;
  const pct = (value) => Math.round((value / total) * 100);
  const reach = Math.min(100, Math.round((daily.calories / KCAL_TARGET) * 100));

  $("#nutritionBody").innerHTML = `
    <div class="kcal-row">
      <div>
        <strong class="kcal-big">${daily.calories}</strong>
        <span class="kcal-unit">kcal a day</span>
      </div>
      <span class="kcal-goal">${reach}% of a ${KCAL_TARGET} kcal guide</span>
    </div>
    <div class="macro-bar" role="img" aria-label="Protein ${pct(pKcal)} percent, carbs ${pct(cKcal)} percent, fat ${pct(fKcal)} percent of calories">
      <span class="seg protein" style="width:${pct(pKcal)}%"></span>
      <span class="seg carbs" style="width:${pct(cKcal)}%"></span>
      <span class="seg fat" style="width:${100 - pct(pKcal) - pct(cKcal)}%"></span>
    </div>
    <ul class="macro-legend">
      <li><i class="dot protein"></i>Protein <strong>${daily.protein} g</strong></li>
      <li><i class="dot carbs"></i>Carbs <strong>${daily.carbs} g</strong></li>
      <li><i class="dot fat"></i>Fat <strong>${daily.fat} g</strong></li>
    </ul>
    ${plan.summary ? `<p class="ai-note">${esc(plan.summary)}</p>` : ""}
    ${plan.nutritionNote ? `<p class="ai-note">${esc(plan.nutritionNote)}</p>` : ""}`;
}

function renderDetail(index) {
  const meal = state.plan && state.plan.meals[index];
  if (!meal) {
    $("#detailBody").innerHTML = "";
    return;
  }
  const people = state.planInput ? state.planInput.people : 1;
  const flag = meal.flags.length
    ? `<div class="notice">${ICON_WARN}<span>May contain: ${esc(meal.flags.join(", "))}. Check the ingredients before cooking.</span></div>`
    : "";

  $("#detailBody").innerHTML = `
    <article class="card detail-card">
      ${meal.image ? `<img class="detail-img" alt="${esc(meal.name)}" src="${esc(imageSrc(meal.image))}">` : ""}
      <p class="slot">Day ${meal.day} · ${esc(meal.slot)}</p>
      <h2 class="detail-title">${esc(meal.name)}</h2>
      <p class="detail-desc">${esc(meal.description)}</p>
      ${flag}
      <div class="detail-stats">
        <div><span>Cost for ${peopleLabel(people)}</span><strong>${pesoExact.format(meal.cost)}</strong></div>
        <div><span>Cook time</span><strong>${meal.time} min</strong></div>
        <div><span>Calories</span><strong>${meal.nutrition.calories} kcal</strong></div>
        <div><span>Protein</span><strong>${meal.nutrition.protein} g</strong></div>
        <div><span>Carbs</span><strong>${meal.nutrition.carbs} g</strong></div>
        <div><span>Fat</span><strong>${meal.nutrition.fat} g</strong></div>
      </div>
      <p class="hint nutrition-hint">Nutrition is per person for one serving.</p>
    </article>

    <article class="card">
      <h3>Ingredients</h3>
      <ul class="ingredient-list">
        ${meal.ingredients
          .map(
            (item) => `<li>
              <div><strong>${esc(item.name)}</strong><small>${esc(item.amount)}</small></div>
              <span>${pesoExact.format(item.cost)}</span>
            </li>`
          )
          .join("")}
      </ul>
    </article>

    ${
      meal.steps.length
        ? `<article class="card">
      <h3>How to cook</h3>
      <ol class="steps">${meal.steps.map((step) => `<li>${esc(step)}</li>`).join("")}</ol>
    </article>`
        : ""
    }

    <button class="btn ghost wide back-bottom" type="button" data-action="back">Back to meals</button>`;
}

function validateInput(input) {
  if (!(input.budget > 0)) return "Enter a budget above zero";
  return "";
}

function stripFences(text) {
  return text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
}

async function generatePlan(input, candidates) {
  const cycleDays = Math.min(7, input.totalDays);
  const cycleBudget = Math.round((input.budget / input.totalDays) * cycleDays);
  const slots = SLOT_NAMES[input.mealsPerDay];

  const model = getModel({
    systemInstruction:
      "You are a Filipino nutritionist and budget meal planner. You do NOT invent meals. You choose meals only from the catalog you are given, by its foodId. " +
      "Return only JSON, no markdown. Shape: " +
      '{"summary": string, "nutritionNote": string, "picks": [{"day": number, "slot": string, "foodId": string}]}. ' +
      "Rules: one pick for every day and every slot requested, in order. Use only foodId values that appear in the catalog. " +
      "A food whose mealTypes does not include the slot should not be used for that slot, unless only one meal per day is requested. " +
      "Costs are PHP per person, so a pick costs costPerPerson times the number of people. Keep the total of all picks at or below 95 percent of the budget for the planned days. " +
      "Vary the meals and avoid repeating a food unless the catalog is too small. " +
      "Across one day, aim for about 1800 to 2200 kcal per person with a good balance of carbs, protein and vegetables. If the budget cannot reach that, get as close as possible and say so in nutritionNote. " +
      "summary is one or two sentences about how this plan fits the budget. nutritionNote is one sentence about the nutrition people get. Use plain English.",
    generationConfig: { responseMimeType: "application/json", temperature: 0.4, maxOutputTokens: 4096 }
  });

  const prompt = JSON.stringify({
    totalBudgetPHP: input.budget,
    peopleEating: input.people,
    mealsPerDay: input.mealsPerDay,
    slotsPerDay: slots,
    durationTotalDays: input.totalDays,
    daysToPlanInDetail: cycleDays,
    budgetForThesePlannedDaysPHP: cycleBudget,
    note:
      input.totalDays > cycleDays
        ? "The plan is a repeating weekly cycle, so these days will be repeated for the whole duration."
        : "These are all the days.",
    catalog: candidates.map((food) => ({
      foodId: food.id,
      name: food.name,
      mealTypes: food.mealTypes,
      costPerPerson: food.costPerServing,
      kcal: food.nutrition.calories,
      proteinG: food.nutrition.protein
    }))
  });

  const result = await model.generateContent(prompt);
  return JSON.parse(stripFences(result.response.text()));
}

async function runPlan() {
  const input = readPlanInput();
  const problem = validateInput(input);
  if (problem) {
    toast(problem, "error");
    return;
  }

  state.planInput = input;
  state.plan = null;
  const runId = ++state.runId;
  state.generating = true;

  if (state.view === "form") goView("result");
  setResultMode("loading");

  const minNeeded = Math.ceil(MIN_PER_PERSON_MEAL * input.totalDays * input.people * input.mealsPerDay);
  if (input.budget < minNeeded) {
    state.generating = false;
    setResultMode(
      "error",
      `${peso.format(input.budget)} is too small for ${plural(input.mealsPerDay, "meal")} a day for ${peopleLabel(input.people)} over ${durationLabel(input.durationValue, input.durationUnit)}. You would need about ${peso.format(minNeeded)}. Try fewer meals, fewer people or a shorter time.`
    );
    return;
  }

  const candidates = eligibleFoods(input);
  if (!candidates.length) {
    state.generating = false;
    setResultMode(
      "error",
      state.foods.length
        ? "None of the foods in the catalog are safe for the allergies you picked. Try removing one, or ask the admin to add more foods."
        : "The food catalog is empty. Ask the admin to add foods first."
    );
    return;
  }

  let raw = {};
  let aiFailed = false;
  try {
    raw = (await generatePlan(input, candidates)) || {};
  } catch (error) {
    aiFailed = true;
    console.error("AI plan error:", error);
  }
  if (runId !== state.runId) return;
  state.generating = false;

  try {
    state.plan = buildPlan(raw, input, candidates);
    if (aiFailed) state.plan.summary = "AI was unavailable, so this plan uses the lowest-cost foods that fit your choices.";
    resetPlanView();
    renderPlan();
    if (aiFailed) toast("AI is unavailable. Showing a low-cost plan instead.", "error");
  } catch (error) {
    console.error("Plan error:", error);
    setResultMode("error", "Could not build the plan. Please try again.");
  }
}

async function handleSavePlan() {
  if (!state.plan) return;
  const button = $("#savePlanBtn");
  setBusy(button, true, "Saving...");
  try {
    const input = state.planInput;
    await api.savePlan({
      budget: input.budget,
      people: input.people,
      days: input.totalDays,
      durationValue: input.durationValue,
      durationUnit: input.durationUnit,
      mealsPerDay: input.mealsPerDay,
      allergies: allergyNames(input),
      allergyKeys: input.allergyKeys,
      otherAllergies: input.otherAllergies,
      total: Math.round(state.plan.total * 100) / 100,
      cycleDays: state.plan.cycleDays,
      cycleCost: Math.round(state.plan.cycleCost * 100) / 100,
      summary: state.plan.summary,
      nutritionNote: state.plan.nutritionNote,
      meals: state.plan.meals,
      shopping: state.plan.shopping
    });
    await loadSaved();
    toast("Plan saved");
  } catch (error) {
    toast(error.message || "Could not save the plan", "error");
  } finally {
    setBusy(button, false, "Save this plan");
  }
}

function fillFormFromPlan(plan) {
  $("#budget").value = plan.budget;
  $("#people").value = plan.people;
  const meals = String(plan.mealsPerDay || 3);
  $$("input[name='mealsPerDay']").forEach((input) => {
    input.checked = input.value === meals;
  });
  $("#durationValue").value = plan.durationValue || plan.days || 1;
  $("#durationUnit").value = plan.durationUnit || "day";
  const keys = new Set(plan.allergyKeys || []);
  $$("#allergyChips input").forEach((input) => {
    input.checked = keys.has(input.value);
  });
  $("#allergyOther").value = (plan.otherAllergies || []).join(", ");
  syncForm();
}

function syncPresets() {
  const value = String(Math.round(Number($("#durationValue").value)));
  const unit = $("#durationUnit").value;
  $$(".preset").forEach((button) => {
    button.classList.toggle("active", button.dataset.value === value && button.dataset.unit === unit);
  });
}

function updateBudgetHint() {
  const input = readPlanInput();
  const hint = $("#budgetHint");
  if (!(input.budget > 0)) {
    hint.hidden = true;
    return;
  }
  hint.hidden = false;
  const perMeal = input.budget / (input.totalDays * input.people * input.mealsPerDay);
  let tone = "good";
  let text = "Plenty of room for variety.";
  if (perMeal < MIN_PER_PERSON_MEAL) {
    tone = "low";
    text = "Too low for this plan. Try fewer days or people.";
  } else if (perMeal < 25) {
    tone = "tight";
    text = "Tight. Expect simple, filling meals.";
  } else if (perMeal < 60) {
    tone = "ok";
    text = "Comfortable for everyday home cooking.";
  }
  hint.className = `budget-hint ${tone}`;
  $("#hintAmount").textContent = peso.format(perMeal);
  $("#hintText").textContent = text;
}

function syncForm() {
  syncPresets();
  updateBudgetHint();
}

function stepInput(button) {
  const input = $(`#${button.dataset.target}`);
  const min = Number(input.min) || 1;
  const max = Number(input.max) || 99;
  const next = Math.round(Number(input.value) || min) + Number(button.dataset.step);
  input.value = Math.min(max, Math.max(min, next));
  syncForm();
}

async function loadSaved() {
  try {
    state.saved = await api.listPlans();
  } catch (error) {
    state.saved = [];
    toast("Could not load saved plans", "error");
  }
  renderSaved();
}

function savedLines(plan) {
  const meals = plan.meals || [];
  if (meals.length && meals[0].items) {
    return meals.map((day) => `<li><strong>Day ${day.day}:</strong> ${day.items.map((item) => esc(item.name)).join(", ")}</li>`);
  }
  const byDay = new Map();
  meals.forEach((meal) => {
    if (!byDay.has(meal.day)) byDay.set(meal.day, []);
    byDay.get(meal.day).push(meal.name);
  });
  return [...byDay.entries()].map(([day, names]) => `<li><strong>Day ${day}:</strong> ${names.map(esc).join(", ")}</li>`);
}

function renderSaved() {
  $("#savedList").innerHTML = state.saved.length
    ? state.saved
        .map((plan) => {
          const span = plan.durationValue ? durationLabel(plan.durationValue, plan.durationUnit) : plural(plan.days, "day");
          return `<article class="saved">
            <h4>${peso.format(plan.budget)} for ${peopleLabel(plan.people)}</h4>
            <div class="meta">${span} · ${timeAgo(plan.createdAt)} · est. ${peso.format(plan.total)}</div>
            <ul>${savedLines(plan).join("")}</ul>
            <div class="saved-actions">
              <button class="btn ghost" data-action="open" data-id="${esc(plan.id)}" type="button">Open</button>
              <button class="btn ghost" data-action="delete" data-id="${esc(plan.id)}" type="button">Delete</button>
            </div>
          </article>`;
        })
        .join("")
    : `<p class="empty-note">No saved plans yet. Plan some meals and press Save this plan.</p>`;
}

async function handleSavedClick(event) {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const plan = state.saved.find((item) => item.id === button.dataset.id);
  if (!plan) return;
  if (button.dataset.action === "open") {
    fillFormFromPlan(plan);
    const isNew = plan.meals && plan.meals.length && !plan.meals[0].items;
    setPage("plan");
    if (!isNew) {
      applyView("form");
      toast("Plan details loaded. Press Plan my meals to build it again.");
      return;
    }
    const input = readPlanInput();
    state.planInput = input;
    state.runId += 1;
    state.generating = false;
    state.plan = {
      summary: plan.summary || "",
      nutritionNote: plan.nutritionNote || "",
      meals: plan.meals.map((meal) => ({ ...meal, flags: meal.flags || [] })),
      shopping: plan.shopping || [],
      cycleDays: plan.cycleDays || Math.min(7, input.totalDays),
      cycleCost: plan.cycleCost || plan.total,
      total: plan.total
    };
    resetPlanView();
    setResultMode("ready");
    renderPlan();
    goView("result");
    return;
  }
  if (!window.confirm("Delete this saved plan? This cannot be undone.")) return;

  try {
    await api.deletePlan(plan.id);
    await loadSaved();
    toast("Plan deleted");
  } catch (error) {
    toast(error.message || "Could not delete the plan", "error");
  }
}

function renderMarkets() {
  const query = $("#priceSearch").value.trim().toLowerCase();
  const market = state.markets.find((entry) => entry.name === state.market);
  $("#marketBack").hidden = !market;
  $("#marketName").hidden = !market;
  $("#marketName").textContent = market ? market.name : "";
  $("#priceSearch").placeholder = market ? "Search item" : "Search market";

  if (market && state.item) return renderPoll();

  if (market) {
    const items = market.items.filter((row) => row.item.toLowerCase().includes(query));
    $("#priceBody").innerHTML = items.length
      ? items.map((row) => `<button class="price-row poll-open" type="button" data-item="${esc(row.item)}" data-unit="${esc(row.unit)}">
          <div class="price-name"><strong>${esc(row.item)}</strong>${row.updatedAt ? `<small>Updated ${timeAgo(row.updatedAt)}</small>` : ""}</div>
          <div class="price-value">${pesoExact.format(row.price)} <small>/ ${esc(row.unit)}</small></div>
          <span class="poll-cta">Poll ›</span>
        </button>`).join("")
      : `<p class="empty-note">No item found.</p>`;
    return;
  }

  const list = state.markets.filter((entry) => entry.name.toLowerCase().includes(query));
  $("#priceBody").innerHTML = list.length
    ? list.map((entry) => `<button class="market-row" type="button" data-market="${esc(entry.name)}">
        <strong>${esc(entry.name)}</strong><span>${plural(entry.items.length, "item")} ›</span>
      </button>`).join("")
    : `<p class="empty-note">No markets to show yet.</p>`;
}

function renderPoll() {
  const { item, unit } = state.item;
  const title = `<h4>${esc(item)} / ${esc(unit)}</h4>`;
  const poll = state.poll;
  if (demoMode || poll === undefined) {
    $("#priceBody").innerHTML = `${title}<p class="empty-note">${demoMode ? "Polls need the server." : "Loading..."}</p>`;
    return;
  }
  if (!poll) {
    $("#priceBody").innerHTML = `${title}<form class="poll-box">
      <label>Duration <select name="days"><option value="1">1 day</option><option value="2">2 days</option></select></label>
      <label>Price seen (optional) <input name="seen" type="number" min="0.01" step="0.01"></label>
      <button type="submit">Start a poll</button></form>`;
    return;
  }
  const labels = { up: "Up", down: "Down", correct: "Price is correct" };
  const done = !poll.open || poll.myVote;
  $("#priceBody").innerHTML = `${title}<div class="poll-box">
    <p>${poll.open ? `Closes ${esc(new Date(poll.expiresAt).toLocaleString())}` : "Poll closed"}${poll.seen === null ? "" : `. Price seen: ${pesoExact.format(poll.seen)}`}</p>
    ${Object.entries(labels).map(([key, label]) => `<button type="button" data-vote="${key}" aria-pressed="${poll.myVote === key}"${done ? " disabled" : ""}>${label} (${poll.counts[key]})</button>`).join("")}
    ${poll.mine && poll.open ? `<button type="button" data-close>Close poll</button>` : ""}</div>`;
}

async function openPoll(item, unit) {
  const target = { item, unit };
  state.item = target;
  state.poll = undefined;
  renderMarkets();
  if (demoMode) return;
  try {
    const polls = await call(`/api/polls?place=${encodeURIComponent(state.market)}`);
    if (state.item !== target) return;
    state.poll = polls.find((poll) => poll.item === item && poll.unit === unit) || null;
    renderMarkets();
  } catch (error) {
    toast(error.message, "error");
  }
}

async function sendPoll(path, body) {
  const target = state.item;
  try {
    const poll = await call(path, "POST", body);
    if (state.item === target) state.poll = poll;
    renderMarkets();
  } catch (error) {
    toast(error.message, "error");
    openPoll(target.item, target.unit);
  }
}

async function loadMarkets() {
  try {
    const markets = await api.markets();
    state.markets = Array.isArray(markets) ? markets : [];
  } catch (error) {
    console.error("Markets error:", error);
    state.markets = [];
  }
  state.market = null;
  state.item = null;
  renderMarkets();
  fillMarketSelect();
}

function renderPrices() {
  const drops = [...state.ingredients]
    .filter((item) => changePct(item) < -0.05)
    .sort((a, b) => changePct(a) - changePct(b))
    .slice(0, 4);
  $("#dropsCard").hidden = !drops.length;
  $("#dropChips").innerHTML = drops
    .map((item) => `<span class="chip-static">${esc(item.name)} ${signed(changePct(item))}</span>`)
    .join("");
}

async function parseReportWithAI(text) {
  const model = getModel({
    systemInstruction:
      "You extract grocery price reports written in Filipino, Bisaya, English or a mix. Return only JSON with these keys: item (string, the common Filipino market name), price (number in PHP for the quantity stated), quantity (number, default 1), unit (one of kg, g, L, ml, piece, bundle, can, pack), place (string, empty if unknown), confidence (number from 0 to 1). If something is unclear use null and lower the confidence.",
    generationConfig: { responseMimeType: "application/json", temperature: 0.1 }
  });
  const result = await model.generateContent(text);
  return JSON.parse(stripFences(result.response.text()));
}

function normalizeParsed(raw) {
  const quantity = Number(raw.quantity) > 0 ? Number(raw.quantity) : 1;
  const price = Number(raw.price) || 0;
  let unit = raw.unit || "kg";
  let perUnit = price / quantity;
  if (unit === "g") {
    unit = "kg";
    perUnit = (price / quantity) * 1000;
  } else if (unit === "ml") {
    unit = "L";
    perUnit = (price / quantity) * 1000;
  }
  return {
    item: raw.item || "",
    price: Math.round(perUnit * 100) / 100,
    unit,
    place: raw.place || "",
    confidence: Math.min(1, Math.max(0, Number(raw.confidence) || 0))
  };
}

async function handleParse() {
  const text = $("#reportText").value.trim();
  if (!text) {
    toast("Type what you saw first", "error");
    return;
  }
  const button = $("#parseBtn");
  setBusy(button, true, "Reading...");
  try {
    const parsed = normalizeParsed(await parseReportWithAI(text));
    state.parsed = { ...parsed, raw: text };
    $("#pItem").value = parsed.item;
    $("#pPrice").value = parsed.price;
    $("#pUnit").value = parsed.unit;
    $("#pPlace").value = parsed.place;
    const badge = $("#parsedConfidence");
    badge.textContent = `${Math.round(parsed.confidence * 100)}% sure`;
    badge.className = `badge ${confidenceClass(parsed.confidence)}`;
    $("#parsedBox").hidden = false;
  } catch (error) {
    toast("AI could not read that. Check that AI Logic is enabled in Firebase.", "error");
  } finally {
    setBusy(button, false, "Read with AI");
  }
}

async function handleSendReport() {
  const item = $("#pItem").value.trim();
  const price = Number($("#pPrice").value);
  if (!item || !(price > 0)) {
    toast("Enter an item and a price above zero", "error");
    return;
  }
  if (!marketValue()) {
    toast("Select a market", "error");
    return;
  }
  const button = $("#sendReportBtn");
  setBusy(button, true, "Sending...");
  try {
    await api.sendReport({
      raw: `${item} ${price}/${$("#pUnit").value} at ${marketValue()}`,
      item,
      price,
      unit: $("#pUnit").value,
      place: marketValue(),
      confidence: 1
    });
    ["#pItem", "#pPrice", "#pPlace"].forEach((id) => { $(id).value = ""; });
    $("#pUnit").value = "kg";
    syncOtherMarket();
    await loadReports();
    toast("Thanks! Your report will be checked before prices change.");
  } catch (error) {
    toast(error.message || "Could not send the report", "error");
  } finally {
    setBusy(button, false, "Send report");
  }
}

async function loadReports() {
  try {
    state.myReports = await api.listReports();
  } catch (error) {
    state.myReports = [];
  }
  $("#myReports").innerHTML = state.myReports.length
    ? state.myReports
        .map(
          (report) => `<li>
            <div>
              ${esc(report.item)} at ${pesoExact.format(report.price)}/${esc(report.unit)}
              <small>${report.place ? `${esc(report.place)} · ` : ""}${timeAgo(report.createdAt)}</small>
            </div>
            <span class="status ${esc(report.status)}">${esc(report.status)}</span>
          </li>`
        )
        .join("")
    : `<li class="empty-note">You have not sent any reports yet.</li>`;
}

async function handleGoogleSignIn() {
  const error = $("#authError");
  error.hidden = true;
  try {
    await signInWithPopup(auth, googleProvider);
  } catch (err) {
    if (err.code === "auth/popup-closed-by-user" || err.code === "auth/cancelled-popup-request") return;
    error.textContent =
      err.code === "auth/unauthorized-domain"
        ? "This domain is not authorized. Add it under Authentication > Settings > Authorized domains in Firebase."
        : "Sign-in failed. Please try again.";
    error.hidden = false;
  }
}

document.addEventListener(
  "error",
  (event) => {
    if (event.target.matches && event.target.matches("img.meal-img, img.detail-img")) event.target.remove();
  },
  true
);
$("#googleSignIn").addEventListener("click", handleGoogleSignIn);
$("#signOutBtn").addEventListener("click", () => signOut(auth));
$$(".nav-btn").forEach((item) => item.addEventListener("click", () => setPage(item.dataset.page)));
$("#planFormView").addEventListener("input", syncForm);
$("#planFormView").addEventListener("change", syncForm);
$$(".step-btn").forEach((button) => button.addEventListener("click", () => stepInput(button)));
$$(".preset").forEach((button) =>
  button.addEventListener("click", () => {
    $("#durationValue").value = button.dataset.value;
    $("#durationUnit").value = button.dataset.unit;
    syncForm();
  })
);
$("#dayTabs").addEventListener("click", (event) => {
  const tab = event.target.closest(".day-tab");
  if (!tab) return;
  state.activeDay = Number(tab.dataset.day);
  renderMeals();
});
$("#shopList").addEventListener("change", (event) => {
  const input = event.target.closest("input[data-key]");
  if (!input) return;
  if (input.checked) state.bought.add(input.dataset.key);
  else state.bought.delete(input.dataset.key);
  input.closest(".shop-item").classList.toggle("done", input.checked);
  updateShopProgress();
});
$("#flagNotice").addEventListener("click", (event) => {
  if (event.target.closest("[data-action='cheaper']")) lowerCost();
});
$("#planBtn").addEventListener("click", runPlan);
$("#regenBtn").addEventListener("click", runPlan);
$("#savePlanBtn").addEventListener("click", handleSavePlan);
$("#editInputsBtn").addEventListener("click", goBack);
$("#backToMealsBtn").addEventListener("click", goBack);
$("#detailBody").addEventListener("click", (event) => {
  if (event.target.closest("[data-action='back']")) goBack();
});
$("#mealList").addEventListener("click", (event) => {
  const card = event.target.closest(".meal-card");
  if (!card) return;
  goView("detail", Number(card.dataset.index));
});
$("#savedList").addEventListener("click", handleSavedClick);
$("#priceSearch").addEventListener("input", renderMarkets);
$("#priceBody").addEventListener("click", (event) => {
  const itemRow = event.target.closest(".poll-open");
  if (itemRow) return openPoll(itemRow.dataset.item, itemRow.dataset.unit);
  const vote = event.target.closest("[data-vote]");
  if (vote) return sendPoll(`/api/polls/${state.poll.id}/vote`, { choice: vote.dataset.vote });
  if (event.target.closest("[data-close]")) return sendPoll(`/api/polls/${state.poll.id}/close`, {});
  const row = event.target.closest(".market-row");
  if (!row) return;
  state.market = row.dataset.market;
  $("#priceSearch").value = "";
  renderMarkets();
});
$("#priceBody").addEventListener("submit", (event) => {
  event.preventDefault();
  const { days, seen } = event.target.elements;
  sendPoll("/api/polls", { place: state.market, ...state.item, days: Number(days.value), seen: seen.value });
});
$("#marketBack").addEventListener("click", () => {
  if (state.item) state.item = null;
  else state.market = null;
  $("#priceSearch").value = "";
  renderMarkets();
});
$("#reportText").addEventListener("keydown", (event) => {
  if (event.key !== "Enter" || event.shiftKey || event.isComposing) return;
  event.preventDefault();
  if ($("#parseBtn").disabled) return;
  if (event.target.value.trim()) toast("Reading your report...");
  $("#parseBtn").click();
});
$("#priceSort").addEventListener("change", renderPrices);
$("#parseBtn").addEventListener("click", handleParse);
$("#pPlace").addEventListener("change", () => {
  if (syncOtherMarket()) $("#pPlaceOther").focus();
});
$("#sendReportBtn").addEventListener("click", handleSendReport);
$("#cancelParsedBtn").addEventListener("click", () => {
  $("#parsedBox").hidden = true;
  state.parsed = null;
});

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    state.user = null;
    state.plan = null;
    showScreen("auth");
    return;
  }
  state.user = user;
  showScreen("loading");
  try {
    const [catalog, foods] = await Promise.all([
      api.catalog(),
      api.foods().catch(() => {
        toast("Could not load the food catalog", "error");
        return [];
      })
    ]);
    state.ingredients = catalog.ingredients;
    state.foods = (Array.isArray(foods) ? foods : []).map((food) => ({
      ...food,
      mealTypes: food.mealTypes || [],
      allergens: food.allergens || [],
      ingredients: food.ingredients || [],
      costPerServing: Number(food.costPerServing) || 0,
      nutrition: food.nutrition || { calories: 0, protein: 0, carbs: 0, fat: 0 }
    }));
    renderUser(user);
    $("#demoBanner").hidden = !demoMode;
    renderPrices();
    showScreen("app");
    setPage("plan");
    applyView("form");
    syncForm();
    history.replaceState({ view: "form" }, "");
    await Promise.all([loadSaved(), loadReports(), loadMarkets()]);
  } catch (error) {
    showScreen("auth");
    toast("Could not load prices", "error");
  }
});