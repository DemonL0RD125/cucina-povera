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

const peso = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" });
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

const hoursAgo = (hours) => new Date(Date.now() - hours * 3600000).toISOString();

const demoStore = {
  ingredients: [
    { id: "i1", name: "Bigas (well-milled)", unit: "kg", price: 52, previous: 50, reports: 14, updated: hoursAgo(5) },
    { id: "i2", name: "Itlog (medium)", unit: "piece", price: 9, previous: 8, reports: 11, updated: hoursAgo(8) },
    { id: "i3", name: "Kamatis", unit: "kg", price: 80, previous: 100, reports: 9, updated: hoursAgo(20) },
    { id: "i4", name: "Sibuyas (pula)", unit: "kg", price: 120, previous: 110, reports: 10, updated: hoursAgo(12) },
    { id: "i5", name: "Bawang", unit: "kg", price: 140, previous: 150, reports: 7, updated: hoursAgo(30) },
    { id: "i6", name: "Manok (whole)", unit: "kg", price: 190, previous: 185, reports: 12, updated: hoursAgo(6) },
    { id: "i7", name: "Baboy (liempo)", unit: "kg", price: 320, previous: 310, reports: 8, updated: hoursAgo(18) },
    { id: "i8", name: "Repolyo", unit: "kg", price: 70, previous: 90, reports: 6, updated: hoursAgo(26) },
    { id: "i9", name: "Sardinas", unit: "can", price: 24, previous: 23, reports: 13, updated: hoursAgo(4) },
    { id: "i10", name: "Kangkong", unit: "bundle", price: 15, previous: 15, reports: 5, updated: hoursAgo(40) },
    { id: "i11", name: "Talong", unit: "kg", price: 90, previous: 80, reports: 6, updated: hoursAgo(15) }
  ],
  reports: [
    { id: "r1", raw: "bigas 52 per kilo sa palengke ng Colon", item: "Bigas (well-milled)", price: 52, unit: "kg", place: "Colon Market", reporter: "user_1042", confidence: 0.94, status: "pending", flag: "", createdAt: hoursAgo(1) },
    { id: "r2", raw: "kamatis 250 ang kilo today", item: "Kamatis", price: 250, unit: "kg", place: "", reporter: "user_2210", confidence: 0.42, status: "pending", flag: "Far above the current median of 80", createdAt: hoursAgo(2) },
    { id: "r3", raw: "Itlog 9 pesos each, Carbon", item: "Itlog (medium)", price: 9, unit: "piece", place: "Carbon Market", reporter: "user_1187", confidence: 0.91, status: "pending", flag: "", createdAt: hoursAgo(3) },
    { id: "r4", raw: "1/2 kilo talong 48 pesos", item: "Talong", price: 96, unit: "kg", place: "", reporter: "user_3301", confidence: 0.78, status: "pending", flag: "", createdAt: hoursAgo(5) },
    { id: "r5", raw: "repolyo 70 per kg sa Tabo-an", item: "Repolyo", price: 70, unit: "kg", place: "Tabo-an Market", reporter: "user_1042", confidence: 0.88, status: "approved", flag: "", createdAt: hoursAgo(26) },
    { id: "r6", raw: "sardinas 24 isa", item: "Sardinas", price: 24, unit: "can", place: "", reporter: "user_4410", confidence: 0.83, status: "approved", flag: "", createdAt: hoursAgo(30) },
    { id: "r7", raw: "liempo 150 lang per kilo", item: "Baboy (liempo)", price: 150, unit: "kg", place: "", reporter: "user_9001", confidence: 0.35, status: "rejected", flag: "Far below the current median of 320", createdAt: hoursAgo(48) }
  ],
  markets: [
    { name: "Himamaylan New Market", items: [
      { item: "Pork (liempo)", price: 340, unit: "kg", updatedAt: hoursAgo(6) },
      { item: "Chicken (whole)", price: 190, unit: "kg", updatedAt: hoursAgo(9) },
      { item: "Bangus", price: 220, unit: "kg", updatedAt: hoursAgo(30) }
    ] },
    { name: "Carbon Market", items: [
      { item: "Pork (liempo)", price: 360, unit: "kg", updatedAt: hoursAgo(12) },
      { item: "Eggs", price: 9, unit: "piece", updatedAt: hoursAgo(3) }
    ] }
  ],
  recipes: [
    { id: "c1", name: "Tinolang Manok", servings: 4, cost: 185, time: 40, ingredients: ["Manok", "Sibuyas", "Bawang", "Kangkong"] },
    { id: "c2", name: "Ginisang Sardinas with Repolyo", servings: 2, cost: 60, time: 15, ingredients: ["Sardinas", "Repolyo", "Bawang", "Kamatis"] },
    { id: "c3", name: "Adobong Kangkong", servings: 3, cost: 45, time: 15, ingredients: ["Kangkong", "Bawang"] },
    { id: "c4", name: "Tortang Talong", servings: 2, cost: 70, time: 20, ingredients: ["Talong", "Itlog", "Sibuyas"] },
    { id: "c5", name: "Itlog na Kamatis", servings: 2, cost: 55, time: 10, ingredients: ["Itlog", "Kamatis", "Sibuyas"] },
    { id: "c6", name: "Pritong Liempo with Kanin", servings: 4, cost: 210, time: 30, ingredients: ["Baboy (liempo)", "Bigas (well-milled)", "Bawang"] }
  ]
};

const MARKET_NAMES = ["Himamaylan New Market", "Carbon Market"];

function demoMarket(place) {
  let market = demoStore.markets.find((entry) => entry.name.toLowerCase() === place.toLowerCase());
  if (!market) {
    market = { name: place, items: [] };
    demoStore.markets.push(market);
  }
  return market;
}

const sameItem = (a, b) => a.item.toLowerCase() === b.item.toLowerCase() && a.unit === b.unit;

const state = {
  markets: [],
  market: MARKET_NAMES[0],
  marketsError: "",
  drafts: new Map(),
  tab: "prices",
  reports: [],
  ingredients: [],
  recipes: [],
  polls: [],
  filter: "pending",
  page: "overview",
  summary: ""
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

const api = {
  async markets() {
    if (demoMode) return structuredClone(demoStore.markets);
    return call("/api/admin/markets");
  },

  async savePrice(entry) {
    if (!demoMode) return call("/api/admin/markets/price", "PUT", entry);
    const items = demoMarket(entry.place).items;
    const found = items.find((row) => sameItem(row, entry));
    const next = { item: entry.item, unit: entry.unit, price: entry.price, updatedAt: new Date().toISOString() };
    if (found) Object.assign(found, next, { item: found.item });
    else items.push(next);
    return { ok: true };
  },

  async deletePrice(entry) {
    if (!demoMode) return call("/api/admin/markets/price", "DELETE", entry);
    const market = demoMarket(entry.place);
    market.items = market.items.filter((row) => !sameItem(row, entry));
    return { ok: true };
  },

  async addItem(entry) {
    if (!demoMode) return call("/api/admin/markets/item", "POST", entry);
    await this.savePrice(entry);
    demoStore.markets.forEach((market) => {
      if (market.name.toLowerCase() === entry.place.toLowerCase()) return;
      if (!market.items.some((row) => sameItem(row, entry))) {
        market.items.push({ item: entry.item, unit: entry.unit, price: null, updatedAt: null });
      }
    });
    return { ok: true };
  },

  async addMarket(name) {
    if (!demoMode) return call("/api/admin/markets", "POST", { name });
    if (demoStore.markets.some((market) => market.name.toLowerCase() === name.toLowerCase())) {
      throw new Error("That market already exists");
    }
    const items = [];
    demoStore.markets.forEach((market) =>
      market.items.forEach((row) => {
        if (!items.some((entry) => sameItem(entry, row))) {
          items.push({ item: row.item, unit: row.unit, price: null, updatedAt: null });
        }
      })
    );
    demoStore.markets.push({ name, items });
    return { ok: true };
  },

  async loadAll() {
    if (demoMode) return structuredClone(demoStore);
    const [reports, ingredients, polls] = await Promise.all([
      call("/api/admin/reports"),
      call("/api/admin/ingredients"),
      call("/api/admin/polls")
    ]);
    return { reports, ingredients, polls };
  },

  async review(id, action) {
    if (!demoMode) return call(`/api/admin/reports/${id}/${action}`, "POST");
    const report = demoStore.reports.find((item) => item.id === id);
    if (!report) return null;
    report.status = action === "approve" ? "approved" : "rejected";
    if (action === "approve") {
      if (report.place) await this.savePrice(report);
      const ingredient = demoStore.ingredients.find(
        (item) => item.name.toLowerCase() === report.item.toLowerCase()
      );
      if (ingredient) {
        ingredient.previous = ingredient.price;
        ingredient.price = Math.round(((ingredient.price + report.price) / 2) * 100) / 100;
        ingredient.reports += 1;
        ingredient.updated = new Date().toISOString();
      }
    }
    return report;
  },

  async saveSummary(text) {
    if (!demoMode) return call("/api/admin/summaries", "POST", { text });
    return { text };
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
  $("#deniedScreen").hidden = name !== "denied";
  $("#app").hidden = name !== "app";
}

function renderUser(user) {
  const name = user.displayName || user.email || "Admin";
  $("#userName").textContent = name;
  $("#userEmail").textContent = user.email || "";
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

function renderOverview() {
  const pending = state.reports.filter((report) => report.status === "pending").length;
  const priced = allRows().filter((row) => row.price !== null);
  const itemCount = new Set(priced.map((row) => `${row.item.trim().toLowerCase()}|${row.unit}`)).size;
  const contributors = new Set(state.reports.map((report) => report.reporter)).size;

  $("#statPending").textContent = pending;
  $("#statIngredients").textContent = itemCount;
  $("#statMarkets").textContent = state.markets.length;
  $("#statContributors").textContent = contributors;

  const pill = $("#pendingPill");
  pill.textContent = pending;
  pill.dataset.zero = pending === 0 ? "true" : "false";

  // Gaps come from the items admins set in Markets: the same item and unit, cheapest vs dearest market.
  const gaps = marketStats().gaps.slice(0, 6);
  $("#moveList").innerHTML = gaps.length
    ? gaps
        .map((entry) => {
          const width = Math.min(100, entry.gap * 100);
          return `<div class="gap-row">
            <div class="gap-top">
              <strong>${esc(entry.item)}</strong><span>per ${esc(entry.unit)}</span>
              <span class="move-pct up">+${pctText(entry.gap)}</span>
            </div>
            <div class="bar-track"><div class="bar-fill up" style="width:${width}%"></div></div>
            <small>Lowest ${esc(entry.low.place)} ${peso.format(entry.low.price)} · Highest ${esc(entry.high.place)} ${peso.format(entry.high.price)}</small>
          </div>`;
        })
        .join("")
    : `<p class="empty-note">Set the same item's price in at least two markets to see gaps.</p>`;

  const recent = [...state.reports]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 5);

  $("#recentList").innerHTML = recent.length
    ? recent
        .map(
          (report) => `<li>
            <div>
              ${esc(report.item)} at ${peso.format(report.price)}/${esc(report.unit)}
              <small>${esc(report.reporter)} · ${timeAgo(report.createdAt)}</small>
            </div>
            <span class="status ${report.status}">${report.status}</span>
          </li>`
        )
        .join("")
    : `<li class="empty-note">No reports yet.</li>`;
}

function renderReports() {
  $$("#filterTabs .tab").forEach((tab) =>
    tab.classList.toggle("active", tab.dataset.filter === state.filter)
  );

  const rows = state.reports
    .filter((report) => state.filter === "all" || report.status === state.filter)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  $("#reportsBody").innerHTML = rows.length
    ? rows
        .map(
          (report) => `<tr>
            <td>
              <div class="raw">“${esc(report.raw)}”</div>
              <div class="meta">${esc(report.reporter)} · ${timeAgo(report.createdAt)}</div>
            </td>
            <td>
              <strong>${esc(report.item)}</strong>
              <div class="meta">${peso.format(report.price)} / ${esc(report.unit)}${report.place ? ` · ${esc(report.place)}` : ""}</div>
              ${report.flag ? `<div class="flag">${esc(report.flag)}</div>` : ""}
            </td>
            <td><span class="badge ${confidenceClass(report.confidence)}">${Math.round(report.confidence * 100)}%</span></td>
            <td><span class="status ${report.status}">${report.status}</span></td>
            <td class="actions">
              ${
                report.status === "pending"
                  ? `<button class="btn approve" data-action="approve" data-id="${esc(report.id)}" type="button">Approve</button>
                     <button class="btn reject" data-action="reject" data-id="${esc(report.id)}" type="button">Reject</button>`
                  : "—"
              }
            </td>
          </tr>`
        )
        .join("")
    : `<tr><td colspan="5" class="empty-note">Nothing here.</td></tr>`;
}

const draftKey = (row) => [row.place, row.item, row.unit].join("|");

const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;
const MAX_SEARCH_ROWS = 200;

function allRows() {
  return state.markets.flatMap((market) => market.items.map((row) => ({ ...row, place: market.name })));
}

function marketRows() {
  return allRows().filter((row) => row.place === state.market);
}

function marketNames() {
  return [...new Set([...MARKET_NAMES, ...state.markets.map((entry) => entry.name)])];
}

function renderMarkets() {
  const names = marketNames();
  if (!names.includes(state.market)) state.market = names[0];
  $("#marketSelect").innerHTML = names
    .map((name) => `<option value="${esc(name)}"${name === state.market ? " selected" : ""}>${esc(name)}</option>`)
    .join("");
  $("#addTarget").textContent = state.market;

  const notice = $("#marketNotice");
  notice.hidden = !state.marketsError;
  notice.textContent = state.marketsError;
  $("#addItemBtn").disabled = Boolean(state.marketsError);
  $("#addMarketToggle").disabled = Boolean(state.marketsError);

  const typed = $("#itemSearch").value.trim();
  const query = typed.toLowerCase();
  const rows = query
    ? allRows()
        .filter((row) => row.item.toLowerCase().includes(query))
        .sort((a, b) => a.item.localeCompare(b.item) || a.place.localeCompare(b.place))
    : marketRows();
  const blank = rows.filter((row) => row.price === null).length;
  const shown = rows.slice(0, MAX_SEARCH_ROWS);

  $("#marketTableWrap").classList.toggle("searching", Boolean(query));
  $("#marketCount").textContent = query
    ? `${plural(rows.length, "result")} for "${typed}" in all markets${rows.length > shown.length ? `, showing the first ${shown.length}` : ""}`
    : `${plural(rows.length, "item")} in ${state.market}${blank ? `, ${blank} without a price` : ""}`;

  $("#marketBody").innerHTML = shown.length
    ? shown
        .map((row) => {
          const draft = state.drafts.get(draftKey(row));
          const unpriced = row.price === null;
          return `<tr data-place="${esc(row.place)}" data-item="${esc(row.item)}" data-unit="${esc(row.unit)}">
            <td><strong>${esc(row.item)}</strong></td>
            <td class="col-market">${esc(row.place)}</td>
            <td><input class="price-input" type="number" min="0.01" step="0.01" inputmode="decimal" placeholder="Set price" aria-label="Price of ${esc(row.item)} per ${esc(row.unit)} at ${esc(row.place)}" value="${esc(draft ?? row.price)}"></td>
            <td>per ${esc(row.unit)}</td>
            <td>${unpriced ? `<span class="badge mid">No price yet</span>` : row.updatedAt ? timeAgo(row.updatedAt) : "—"}</td>
            <td class="actions">
              <button class="btn approve" data-price="save" type="button"${draft === undefined || draft === "" ? " disabled" : ""}>Save</button>
              <button class="btn reject" data-price="delete" type="button">Delete</button>
            </td>
          </tr>`;
        })
        .join("")
    : `<tr><td colspan="6" class="empty-note">${query ? "No item found in any market." : "No items in this market yet. Add an item below."}</td></tr>`;
}

async function loadMarkets() {
  try {
    state.markets = await api.markets();
    state.marketsError = "";
  } catch (error) {
    state.markets = [];
    state.marketsError = `Could not load market prices. ${error.message}`;
  }
  renderMarkets();
  renderInsights();
  renderOverview();
}

function findRow(element) {
  const line = element.closest("tr[data-item]");
  if (!line) return null;
  return (
    allRows().find(
      (row) => row.place === line.dataset.place && row.item === line.dataset.item && row.unit === line.dataset.unit
    ) || null
  );
}

async function savePrice(row) {
  const key = draftKey(row);
  const price = Number(state.drafts.get(key));
  if (!(price > 0)) {
    toast("Enter a price above zero", "error");
    return;
  }
  try {
    await api.savePrice({ place: row.place, item: row.item, unit: row.unit, price });
    state.drafts.delete(key);
    await loadMarkets();
    toast("Price saved");
  } catch (error) {
    toast(error.message || "Could not save the price", "error");
  }
}

async function deletePrice(row) {
  if (!window.confirm(`Delete "${row.item}" from ${row.place}?`)) return;
  try {
    await api.deletePrice({ place: row.place, item: row.item, unit: row.unit });
    state.drafts.delete(draftKey(row));
    await loadMarkets();
    toast("Item deleted");
  } catch (error) {
    toast(error.message || "Could not delete the item", "error");
  }
}

async function handleAddItem(event) {
  event.preventDefault();
  const item = $("#newItem").value.trim();
  const price = Number($("#newPrice").value);
  const unit = $("#newUnit").value;
  if (!item || !(price > 0)) {
    toast("Enter an item and a price above zero", "error");
    return;
  }
  const existing = marketRows().find((row) => sameItem(row, { item, unit }));
  if (existing && existing.price !== null) {
    toast("That item is already listed. Edit its price instead.", "error");
    return;
  }
  const button = $("#addItemBtn");
  setBusy(button, true, "Adding...");
  try {
    await api.addItem({ place: state.market, item, unit, price });
    $("#addItemForm").reset();
    await loadMarkets();
    toast(state.markets.length > 1 ? "Item added. Other markets have it with a blank price." : "Item added");
  } catch (error) {
    toast(error.message || "Could not add the item", "error");
  } finally {
    setBusy(button, false, "Add item");
  }
}

function toggleAddMarket(open) {
  $("#addMarketForm").hidden = !open;
  const toggle = $("#addMarketToggle");
  toggle.setAttribute("aria-expanded", String(open));
  if (open) {
    $("#newMarket").focus();
  } else {
    $("#addMarketForm").reset();
    toggle.focus();
  }
}

async function handleAddMarket(event) {
  event.preventDefault();
  const field = $("#newMarket");
  const name = field.value.trim().replace(/\s+/g, " ");
  if (!name) {
    toast("Enter a market name", "error");
    field.focus();
    return;
  }
  if (marketNames().some((entry) => entry.toLowerCase() === name.toLowerCase())) {
    toast("That market already exists", "error");
    field.focus();
    return;
  }
  const button = $("#addMarketBtn");
  setBusy(button, true, "Creating...");
  try {
    await api.addMarket(name);
    state.market = name;
    $("#itemSearch").value = "";
    toggleAddMarket(false);
    await loadMarkets();
    toast(`${name} added. Set its prices by hand.`);
  } catch (error) {
    toast(error.message || "Could not add the market", "error");
  } finally {
    setBusy(button, false, "Create market");
  }
}

function setTab(name) {
  state.tab = name;
  $$("#marketTabs .tab").forEach((tab) => {
    const active = tab.dataset.tab === name;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", String(active));
  });
  $("#panel-prices").hidden = name !== "prices";
  $("#panel-reports").hidden = name !== "reports";
  if (name === "reports") renderInsights();
}

function renderPolls() {
  $("#pollPill").textContent = state.polls.length;
  $("#pollGrid").innerHTML = state.polls.length
    ? state.polls
        .map(
          (poll) => `<article class="recipe" data-id="${esc(poll.id)}">
            <h4>${esc(poll.item)} / ${esc(poll.unit)}</h4>
            <p>${esc(poll.place)}. Price at poll start: ${peso.format(poll.price)}. Price seen: ${poll.seen === null ? "none" : peso.format(poll.seen)}</p>
            <div class="recipe-stats">
              <div><span>Up</span><strong>${poll.counts.up}</strong></div>
              <div><span>Down</span><strong>${poll.counts.down}</strong></div>
              <div><span>Correct</span><strong>${poll.counts.correct}</strong></div>
            </div>
            <form>
              <input type="number" name="price" min="0.01" step="0.01" required placeholder="New price" aria-label="New price for ${esc(poll.item)}">
              <button type="submit">Update price</button>
              <button type="button" data-dismiss>Dismiss</button>
            </form>
          </article>`
        )
        .join("")
    : `<p class="empty-note">No polls to review.</p>`;
}

async function resolvePoll(card, body) {
  try {
    await call(`/api/admin/polls/${card.dataset.id}/resolve`, "POST", body);
    toast(body.action === "update" ? "Price updated" : "Poll dismissed");
    await refresh();
  } catch (error) {
    toast(error.message, "error");
  }
}

$("#pollGrid").addEventListener("submit", (event) => {
  event.preventDefault();
  resolvePoll(event.target.closest("article"), { action: "update", price: Number(event.target.price.value) });
});

$("#pollGrid").addEventListener("click", (event) => {
  if (event.target.matches("[data-dismiss]")) resolvePoll(event.target.closest("article"), { action: "dismiss" });
});

function renderAll() {
  renderOverview();
  renderReports();
  renderPolls();
}

async function refresh() {
  try {
    const data = await api.loadAll();
    state.reports = data.reports;
    state.ingredients = data.ingredients;
    state.polls = data.polls || [];
    renderAll();
    await loadMarkets();
  } catch (error) {
    toast(error.message || "Could not load data", "error");
  }
}

const pages = {
  foods: ["Foods catalog", "Meals, nutrition and per-person costs for the planner"],
  overview: ["Overview", "Market prices at a glance"],
  markets: ["Markets", "Search, edit and add market prices, and review reports"],
  polls: ["Poll reviews", "Closed polls with 5 or more votes"],
  summary: ["AI weekly summary", "A short digest of price changes"]
};

function setPage(name) {
  state.page = name;
  $$(".page").forEach((page) => page.classList.toggle("active", page.id === `page-${name}`));
  $$(".nav-item").forEach((item) => item.classList.toggle("active", item.dataset.page === name));
  $("#pageTitle").textContent = pages[name][0];
  $("#pageSub").textContent = pages[name][1];
  closeMenu();
  if (name === "foods") foodsPage.load();
  if (name === "markets") renderInsights();
}

function openMenu() {
  $("#sidebar").classList.add("open");
  $("#overlay").classList.add("show");
}

function closeMenu() {
  $("#sidebar").classList.remove("open");
  $("#overlay").classList.remove("show");
}

function setBusy(button, busy, label) {
  button.disabled = busy;
  if (label) button.textContent = label;
}

const insight = { key: "", status: "idle", text: "", run: 0 };

const pctText = (value) => `${Math.round(Math.abs(value) * 1000) / 10}%`;

function marketStats() {
  const groups = new Map();
  allRows()
    .filter((row) => row.price !== null)
    .forEach((row) => {
      const key = `${row.item.trim().toLowerCase()}|${row.unit}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(row);
    });

  const totals = new Map();
  const items = [];
  groups.forEach((rows) => {
    if (new Set(rows.map((row) => row.place)).size < 2) return;
    const sorted = [...rows].sort((a, b) => a.price - b.price);
    const low = sorted[0];
    const high = sorted[sorted.length - 1];
    const average = rows.reduce((sum, row) => sum + row.price, 0) / rows.length;
    rows.forEach((row) => {
      const entry = totals.get(row.place) || { name: row.place, sum: 0, count: 0 };
      entry.sum += row.price / average;
      entry.count += 1;
      totals.set(row.place, entry);
    });
    items.push({ item: low.item, unit: low.unit, low, high, gap: (high.price - low.price) / low.price });
  });

  const markets = [...totals.values()]
    .map((entry) => ({ name: entry.name, index: entry.sum / entry.count - 1, shared: entry.count }))
    .sort((a, b) => a.index - b.index);
  const gaps = items.filter((entry) => entry.gap > 0).sort((a, b) => b.gap - a.gap);
  const blank = allRows().filter((row) => row.price === null).length;
  return { ok: markets.length >= 2, markets, gaps, shared: items.length, blank };
}

function insightFacts(stats) {
  return {
    marketsCheapestFirst: stats.markets.map((entry) => ({
      market: entry.name,
      percentVersusAverage: Math.round(entry.index * 1000) / 10,
      sharedItems: entry.shared
    })),
    biggestGaps: stats.gaps.slice(0, 5).map((entry) => ({
      item: entry.item,
      unit: entry.unit,
      lowest: { market: entry.low.place, price: entry.low.price },
      highest: { market: entry.high.place, price: entry.high.price },
      gapPercent: Math.round(entry.gap * 1000) / 10
    }))
  };
}

function paintInsightText() {
  const box = $("#aiSummary");
  if (!box) return;
  box.setAttribute("aria-busy", String(insight.status === "loading"));
  if (insight.status === "loading") {
    box.innerHTML = `<p class="empty-note">Writing the summary...</p>`;
  } else if (insight.status === "done" && insight.text) {
    const lines = insight.text
      .split("\n")
      .map((line) => line.replace(/^[-*•]\s*/, "").trim())
      .filter(Boolean);
    box.innerHTML = `<ul>${lines.map((line) => `<li>${esc(line)}</li>`).join("")}</ul>`;
  } else if (insight.status === "error") {
    box.innerHTML = `<p class="empty-note">AI could not write the summary just now. The figures above are calculated straight from your prices. Press Refresh summary to try again.</p>`;
  } else {
    box.innerHTML = "";
  }
}

async function writeInsightSummary(stats, force) {
  const key = JSON.stringify(insightFacts(stats));
  if (!force && key === insight.key) return;
  insight.key = key;
  insight.status = "loading";
  insight.text = "";
  paintInsightText();
  const run = ++insight.run;
  try {
    const model = getModel({
      systemInstruction:
        "You summarize a market price comparison for the admin of a budget meal planning app in the Philippines. Write 3 or 4 short lines, each starting with a dash. First say which market is cheapest overall and which is most expensive overall. Then name the two items with the biggest price gaps, with the cheapest and the most expensive market for each. End with one practical tip for a cook on a tight budget. Use only the data provided, prices in PHP, plain English.",
      generationConfig: { temperature: 0.3 }
    });
    const result = await model.generateContent(key);
    if (run !== insight.run) return;
    insight.text = result.response.text().trim();
    insight.status = insight.text ? "done" : "error";
  } catch (error) {
    if (run !== insight.run) return;
    insight.status = "error";
  }
  paintInsightText();
}

function renderInsights() {
  const body = $("#insightsBody");
  const stats = marketStats();
  if (!stats.ok) {
    insight.key = "";
    insight.status = "idle";
    body.innerHTML = `<p class="empty-note">Not enough prices to compare yet. Set the price of the same item in at least two markets and the summary appears here.${stats.blank ? ` ${plural(stats.blank, "price")} still blank.` : ""}</p>`;
    return;
  }

  const cheapest = stats.markets[0];
  const dearest = stats.markets[stats.markets.length - 1];
  const tile = (kind, label, market, text) => `<div class="insight ${kind}">
    <span>${label}</span>
    <strong>${esc(market.name)}</strong>
    <small>${text}</small>
  </div>`;

  body.innerHTML = `
    <div class="insight-tiles">
      ${tile("low", "Cheapest market", cheapest, `${pctText(cheapest.index)} ${cheapest.index < 0 ? "below" : "above"} the average · ${plural(cheapest.shared, "shared item")}`)}
      ${tile("high", "Most expensive market", dearest, `${pctText(dearest.index)} ${dearest.index < 0 ? "below" : "above"} the average · ${plural(dearest.shared, "shared item")}`)}
    </div>
    <div class="ai-summary">
      <h4>AI summary</h4>
      <div id="aiSummary" aria-live="polite"></div>
    </div>
    ${
      stats.gaps.length
        ? `<h4 class="gap-title">Biggest price gaps</h4>
    <div class="table-wrap">
      <table class="gap-table">
        <thead>
          <tr><th>Item</th><th>Lowest</th><th>Highest</th><th>Gap</th></tr>
        </thead>
        <tbody>
          ${stats.gaps
            .slice(0, 8)
            .map(
              (entry) => `<tr>
            <td><strong>${esc(entry.item)}</strong><div class="meta">per ${esc(entry.unit)}</div></td>
            <td>${esc(entry.low.place)}<div class="meta">${peso.format(entry.low.price)}</div></td>
            <td>${esc(entry.high.place)}<div class="meta">${peso.format(entry.high.price)}</div></td>
            <td><span class="badge up">+${pctText(entry.gap)}</span></td>
          </tr>`
            )
            .join("")}
        </tbody>
      </table>
    </div>`
        : `<p class="empty-note">Every shared item costs the same in all markets.</p>`
    }
    ${stats.blank ? `<p class="hint">${plural(stats.blank, "price")} still blank and left out of this comparison.</p>` : ""}`;

  paintInsightText();
  if (state.page === "markets" && state.tab === "reports") writeInsightSummary(stats, false);
}

async function handleReview(id, action) {
  try {
    await api.review(id, action);
    await refresh();
    toast(action === "approve" ? "Report approved and prices updated" : "Report rejected");
  } catch (error) {
    toast(error.message || "Could not update the report", "error");
  }
}

async function handleGenerateSummary() {
  if (!state.ingredients.length) {
    toast("No price data to summarize", "error");
    return;
  }
  const button = $("#generateBtn");
  setBusy(button, true, "Writing...");
  try {
    const lines = state.ingredients
      .map(
        (item) =>
          `${item.name}: ${item.previous} to ${item.price} PHP per ${item.unit} (${signed(changePct(item))})`
      )
      .join("\n");
    const model = getModel({
      systemInstruction:
        "You write a short weekly market price summary for a budget meal planning app used in the Philippines. Write 4 to 6 short lines, each starting with a dash. Mention the biggest increases, the biggest drops, and end with one practical tip for cooks on a tight budget. Use only the data provided and plain English.",
      generationConfig: { temperature: 0.4 }
    });
    const result = await model.generateContent(lines);
    state.summary = result.response.text().trim();
    const box = $("#summaryText");
    box.textContent = state.summary;
    box.classList.remove("empty");
    $("#saveSummaryBtn").disabled = false;
    $("#copySummaryBtn").disabled = false;
  } catch (error) {
    toast("AI could not write the summary. Check that AI Logic is enabled.", "error");
  } finally {
    setBusy(button, false, "Generate summary");
  }
}

async function handleSaveSummary() {
  const button = $("#saveSummaryBtn");
  setBusy(button, true, "Saving...");
  try {
    await api.saveSummary(state.summary);
    toast("Summary saved");
  } catch (error) {
    toast(error.message || "Could not save the summary", "error");
  } finally {
    setBusy(button, false, "Save summary");
  }
}

async function handleCopySummary() {
  try {
    await navigator.clipboard.writeText(state.summary);
    toast("Copied to clipboard");
  } catch (error) {
    toast("Could not copy. Select the text and copy it manually.", "error");
  }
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

const foodsPage = (() => {
const UNITS = ["g", "kg", "ml", "L", "piece", "clove", "tbsp", "tsp", "cup", "can", "pack", "bundle"];
const MEAL_TYPES = ["breakfast", "lunch", "dinner"];
const ALLERGENS = ["peanut", "treenut", "shellfish", "fish", "egg", "dairy", "soy", "wheat"];
const MAX_IMAGE_MB = 20;
const MAX_EXPORT_EDGE = 1200;

const esc = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));

const state = {
  foods: [],
  query: "",
  editingId: null,
  aiFilled: false
};

const photo = {
  serverUrl: "",
  pendingFile: null,
  pendingUrl: "",
  sourceUrl: ""
};

const crop = { img: null, imgW: 0, imgH: 0, zoom: 1, offsetX: 0, offsetY: 0, drag: null };

async function call(path, method = "GET", body) {
  const token = await auth.currentUser.getIdToken();
  const headers = { Authorization: `Bearer ${token}` };
  if (body && !(body instanceof FormData)) headers["Content-Type"] = "application/json";
  const response = await fetch(`${BACKEND_URL}${path}`, {
    method,
    headers,
    body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined
  });
  let data = null;
  try { data = await response.json(); } catch { data = null; }
  if (!response.ok) {
    const failure = new Error((data && data.error) || `Request failed (${response.status})`);
    failure.status = response.status;
    throw failure;
  }
  return data;
}

function ingredientRow(item = { name: "", qty: "", unit: "g", cost: "" }) {
  const row = document.createElement("div");
  row.className = "ing-row";
  row.innerHTML = `
    <input class="ing-name" type="text" maxlength="60" placeholder="Ingredient" aria-label="Ingredient name" value="${esc(item.name)}">
    <input class="ing-qty" type="number" min="0" step="any" placeholder="0" aria-label="Quantity" value="${esc(item.qty)}">
    <select class="ing-unit" aria-label="Unit">${UNITS.map((unit) => `<option${unit === item.unit ? " selected" : ""}>${unit}</option>`).join("")}</select>
    <div class="ing-cost-wrap">
      <span class="ing-currency">₱</span>
      <input class="ing-cost" type="number" min="0" step="0.01" placeholder="0.00" aria-label="Cost in pesos" value="${esc(item.cost)}">
    </div>
    <button class="icon-btn" type="button" data-remove aria-label="Remove ingredient">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
    </button>`;
  return row;
}

function updateCost() {
  const total = $$(".ing-cost").reduce((sum, input) => sum + (Number(input.value) || 0), 0);
  $("#costTotal").textContent = peso.format(total);
}

function revoke(url) {
  if (url && url.startsWith("blob:")) URL.revokeObjectURL(url);
}

function clearPending() {
  revoke(photo.pendingUrl);
  revoke(photo.sourceUrl);
  photo.pendingFile = null;
  photo.pendingUrl = "";
  photo.sourceUrl = "";
}

function currentPhotoSrc() {
  return photo.pendingUrl || photo.serverUrl || "";
}

function setPhoto(src) {
  const box = $("#photoBox");
  if (!src) { box.innerHTML = "<span>No photo</span>"; return; }
  box.innerHTML = `<img alt="" src="${esc(src)}">`;
}

function refreshPhotoUI() {
  setPhoto(currentPhotoSrc());
  $("#adjustPhotoBtn").hidden = !photo.sourceUrl;
  $("#removeImageWrap").hidden = !(photo.serverUrl || photo.pendingFile);
  if (!photo.serverUrl && !photo.pendingFile) $("#fRemoveImage").checked = false;
}

function cropGeom(cw, ch) {
  const { imgW, imgH, zoom } = crop;
  const baseScale = Math.max(cw / imgW, ch / imgH);
  const s = baseScale * zoom;
  return { dw: imgW * s, dh: imgH * s, baseScale, s };
}

function clampCrop() {
  const canvas = $("#cropCanvas");
  const { dw, dh } = cropGeom(canvas.width, canvas.height);
  const maxX = Math.max(0, (dw - canvas.width) / 2);
  const maxY = Math.max(0, (dh - canvas.height) / 2);
  crop.offsetX = Math.max(-maxX, Math.min(maxX, crop.offsetX));
  crop.offsetY = Math.max(-maxY, Math.min(maxY, crop.offsetY));
}

function drawCrop() {
  const canvas = $("#cropCanvas");
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!crop.img) return;
  const { dw, dh } = cropGeom(canvas.width, canvas.height);
  const dx = (canvas.width - dw) / 2 + crop.offsetX;
  const dy = (canvas.height - dh) / 2 + crop.offsetY;
  ctx.drawImage(crop.img, dx, dy, dw, dh);
}

function openCrop(sourceUrl) {
  const img = new Image();
  img.onload = () => {
    crop.img = img;
    crop.imgW = img.naturalWidth;
    crop.imgH = img.naturalHeight;
    crop.zoom = 1;
    crop.offsetX = 0;
    crop.offsetY = 0;
    $("#cropZoom").value = "1";
    $("#cropModal").hidden = false;
    clampCrop();
    drawCrop();
  };
  img.onerror = () => {
    revoke(sourceUrl);
    toast("That image could not be opened. Pick another.", "error");
  };
  img.src = sourceUrl;
}

function closeCrop() {
  $("#cropModal").hidden = true;
  crop.img = null;
  crop.drag = null;
}

async function exportCrop() {
  const preview = $("#cropCanvas");
  const cw = preview.width;
  const ch = preview.height;
  const { img, imgW, imgH, zoom, offsetX, offsetY } = crop;

  const { s } = cropGeom(cw, ch);
  const sourceCropW = cw / s;
  const outW = Math.max(1, Math.min(MAX_EXPORT_EDGE, Math.round(sourceCropW)));
  const outH = Math.round(outW * (ch / cw));

  const out = document.createElement("canvas");
  out.width = outW;
  out.height = outH;

  const ratio = outW / cw;
  const baseOut = Math.max(outW / imgW, outH / imgH);
  const sOut = baseOut * zoom;
  const dw = imgW * sOut;
  const dh = imgH * sOut;
  const dx = (outW - dw) / 2 + offsetX * ratio;
  const dy = (outH - dh) / 2 + offsetY * ratio;

  const ctx = out.getContext("2d");
  ctx.drawImage(img, dx, dy, dw, dh);

  const blob = await new Promise((resolve) => out.toBlob(resolve, "image/jpeg", 0.85));
  if (!blob) throw new Error("Could not export the photo");
  return new File([blob], "food.jpg", { type: "image/jpeg" });
}

function buildFoodPrompt(foodName, mine = []) {
  const fixed = mine.length
    ? `\n\nThe admin already chose the ingredients below. Use exactly these, with the same names and order, and add none. Keep any qty, unit and cost given; estimate only blank ones. Base nutrition, allergens and steps on them.\n${JSON.stringify(mine.map(({ name, qty, unit, cost }) => ({ name, qty, unit, cost })))}`
    : "";
  return `You help a Filipino budget meal-planning app fill ONE food entry for ONE person, ONE serving. The admin typed the food name below. Reply with ONLY valid JSON matching this exact shape — no markdown, no commentary, no trailing commas:

{
  "description": string,
  "timeMinutes": integer,
  "mealTypes": ["breakfast"|"lunch"|"dinner", ...],
  "nutrition": { "calories": integer, "protein": integer, "carbs": integer, "fat": integer },
  "allergens": ["peanut"|"treenut"|"shellfish"|"fish"|"egg"|"dairy"|"soy"|"wheat", ...],
  "ingredients": [ { "name": string, "qty": number, "unit": "g"|"kg"|"ml"|"L"|"piece"|"clove"|"tbsp"|"tsp"|"cup"|"can"|"pack"|"bundle", "cost": number } ],
  "steps": [string, ...]
}

Rules:
- description: one sentence, under 280 characters.
- timeMinutes: total cooking time, integer 5-240.
- mealTypes: every type this dish fits; never empty.
- nutrition: per serving for one person; whole numbers only.
- allergens: only ones actually in the dish; empty array if none.
- ingredients: 3-12 items, each with a positive qty, a unit from the list above, and a cost in PHP for THAT quantity for one person.
- costs: realistic Philippine market prices in PHP in 2024-2025 (e.g. 1 piece egg ~ 8, 100 g chicken ~ 25, 1 tbsp soy sauce ~ 2).
- steps: 2-10 short imperative sentences, in cooking order.
- Return strict valid JSON only. Nothing before or after it.

Food name: ${JSON.stringify(foodName)}${fixed}`;
}

async function fetchAIFood(foodName, mine) {
  const model = getModel({
    generationConfig: {
      responseMimeType: "application/json",
      temperature: 0.3
    }
  });
  const result = await model.generateContent(buildFoodPrompt(foodName, mine));
  return parseJSONLoose(result.response.text());
}

function parseJSONLoose(text) {
  try { return JSON.parse(text); } catch {}
  const match = String(text).match(/\{[\s\S]*\}/);
  if (!match) throw new Error("AI did not return JSON");
  return JSON.parse(match[0]);
}

function sanitizeAIFood(raw, fallbackName) {
  const unitSet = new Set(UNITS);
  const n = (v, min = 0) => {
    const x = Number(v);
    return Number.isFinite(x) && x >= min ? x : min;
  };
  const lower = (arr) => (Array.isArray(arr) ? arr : [])
    .map((s) => String(s || "").toLowerCase().trim())
    .filter(Boolean);

  const mealTypes = [...new Set(lower(raw.mealTypes))].filter((x) => MEAL_TYPES.includes(x));
  if (!mealTypes.length) mealTypes.push("lunch");

  const allergens = [...new Set(lower(raw.allergens))].filter((x) => ALLERGENS.includes(x));

  const nutrition = {
    calories: Math.round(n(raw.nutrition?.calories, 0)),
    protein: Math.round(n(raw.nutrition?.protein, 0)),
    carbs: Math.round(n(raw.nutrition?.carbs, 0)),
    fat: Math.round(n(raw.nutrition?.fat, 0))
  };

  const ingredients = (Array.isArray(raw.ingredients) ? raw.ingredients : [])
    .map((it) => ({
      name: String(it?.name || "").trim().slice(0, 60),
      qty: n(it?.qty, 0),
      unit: unitSet.has(String(it?.unit || "").trim()) ? String(it.unit).trim() : "g",
      cost: n(it?.cost, 0)
    }))
    .filter((it) => it.name && it.qty > 0)
    .slice(0, 12);

  const steps = (Array.isArray(raw.steps) ? raw.steps : [])
    .map((s) => String(s || "").trim())
    .filter(Boolean)
    .slice(0, 12);

  return {
    name: fallbackName,
    description: String(raw.description || "").trim().slice(0, 300),
    timeMinutes: Math.max(1, Math.min(600, Math.round(n(raw.timeMinutes, 20)))),
    mealTypes,
    allergens,
    nutrition,
    ingredients,
    steps
  };
}

function namedRows() {
  return $$(".ing-row")
    .map((row) => ({
      row,
      name: $(".ing-name", row).value.trim(),
      qty: $(".ing-qty", row).value,
      unit: $(".ing-unit", row).value,
      cost: $(".ing-cost", row).value
    }))
    .filter((item) => item.name);
}

function fillBlanks(rows, suggestions) {
  for (const item of rows) {
    const match = suggestions.find((s) => s.name.toLowerCase() === item.name.toLowerCase());
    if (!match) continue;
    if (!item.qty) {
      $(".ing-qty", item.row).value = match.qty;
      $(".ing-unit", item.row).value = match.unit;
    }
    if (!item.cost && $(".ing-unit", item.row).value === match.unit) $(".ing-cost", item.row).value = match.cost;
  }
}

function applyAIFood(data) {
  $("#fDesc").value = data.description;
  $("#fTime").value = data.timeMinutes;
  $("#nCal").value = data.nutrition.calories;
  $("#nPro").value = data.nutrition.protein;
  $("#nCarb").value = data.nutrition.carbs;
  $("#nFat").value = data.nutrition.fat;
  $("#fSteps").value = data.steps.join("\n");
  $$("#fMealTypes input").forEach((inp) => (inp.checked = data.mealTypes.includes(inp.value)));
  $$("#fAllergens input").forEach((inp) => (inp.checked = inp.checked || data.allergens.includes(inp.value)));
  const rows = namedRows();
  if (rows.length) fillBlanks(rows, data.ingredients);
  else if (data.ingredients.length) $("#ingRows").replaceChildren(...data.ingredients.map(ingredientRow));
  updateCost();

  state.aiFilled = true;
  $("#aiBanner").hidden = false;
  $("#aiReviewWrap").hidden = false;
  $("#aiReviewCheck").checked = false;
}

function clearAIFilledState() {
  state.aiFilled = false;
  $("#aiBanner").hidden = true;
  $("#aiReviewWrap").hidden = true;
  $("#aiReviewCheck").checked = false;
}

function hasManualContent() {
  return (
    !!$("#fDesc").value.trim() ||
    !!$("#fSteps").value.trim() ||
    $$("#fMealTypes input:checked").length > 0 ||
    $$("#fAllergens input:checked").length > 0 ||
    Number($("#nCal").value) > 0 ||
    Number($("#nPro").value) > 0 ||
    Number($("#nCarb").value) > 0 ||
    Number($("#nFat").value) > 0
  );
}

async function handleAIFill() {
  const name = $("#fName").value.trim();
  if (!name) return toast("Type the food name first", "error");

  if (hasManualContent() && !state.aiFilled) {
    if (!window.confirm("AI will replace the current details. Your ingredients stay, and ticked allergens stay ticked. Continue?")) return;
  }

  const btn = $("#aiFillBtn");
  const original = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = `<span class="btn-spinner"></span><span>Asking AI…</span>`;
  try {
    const editing = state.editingId;
    const raw = await fetchAIFood(name, namedRows());
    if (editing !== state.editingId || $("#fName").value.trim() !== name) return undefined;
    applyAIFood(sanitizeAIFood(raw, name));
    toast("Details filled — review before saving");
  } catch (error) {
    console.error("[AI fill]", error);
    toast(error?.message || "AI could not fill this. You can enter details manually.", "error");
  } finally {
    btn.disabled = false;
    btn.innerHTML = original;
  }
  return undefined;
}

function resetForm() {
  state.editingId = null;
  clearPending();
  photo.serverUrl = "";
  $("#foodForm").reset();
  $("#fActive").checked = true;
  $("#fRemoveImage").checked = false;
  $("#ingRows").replaceChildren(ingredientRow(), ingredientRow());
  $("#formTitle").textContent = "Add a food";
  $("#resetBtn").hidden = true;
  $("#formMsg").textContent = "";
  clearAIFilledState();
  refreshPhotoUI();
  updateCost();
}

function editFood(food) {
  resetForm();
  state.editingId = food.id;
  photo.serverUrl = food.imageUrl ? `${BACKEND_URL}${food.imageUrl}` : "";
  $("#fName").value = food.name;
  $("#fTime").value = food.timeMinutes;
  $("#fDesc").value = food.description;
  $("#nCal").value = food.nutrition.calories;
  $("#nPro").value = food.nutrition.protein;
  $("#nCarb").value = food.nutrition.carbs;
  $("#nFat").value = food.nutrition.fat;
  $("#fSteps").value = food.steps.join("\n");
  $("#fActive").checked = food.active;
  $$("#fMealTypes input").forEach((input) => (input.checked = food.mealTypes.includes(input.value)));
  $$("#fAllergens input").forEach((input) => (input.checked = food.allergens.includes(input.value)));
  $("#ingRows").replaceChildren(...food.ingredients.map(ingredientRow));
  $("#formTitle").textContent = `Editing: ${food.name}`;
  $("#resetBtn").hidden = false;
  refreshPhotoUI();
  updateCost();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function readForm() {
  const ingredients = $$(".ing-row")
    .map((row) => ({
      name: $(".ing-name", row).value.trim(),
      qty: Number($(".ing-qty", row).value),
      unit: $(".ing-unit", row).value,
      cost: Number($(".ing-cost", row).value) || 0
    }))
    .filter((item) => item.name);

  return {
    name: $("#fName").value.trim(),
    description: $("#fDesc").value.trim(),
    timeMinutes: Number($("#fTime").value),
    mealTypes: $$("#fMealTypes input:checked").map((input) => input.value),
    allergens: $$("#fAllergens input:checked").map((input) => input.value),
    nutrition: {
      calories: Number($("#nCal").value) || 0,
      protein: Number($("#nPro").value) || 0,
      carbs: Number($("#nCarb").value) || 0,
      fat: Number($("#nFat").value) || 0
    },
    ingredients,
    steps: $("#fSteps").value.split("\n").map((line) => line.trim()).filter(Boolean),
    active: $("#fActive").checked
  };
}

async function handleSubmit(event) {
  event.preventDefault();

  if (state.aiFilled && !$("#aiReviewCheck").checked) {
    $("#aiReviewCheck").focus();
    return toast("Tick \"I've reviewed the AI-filled values\" before saving.", "error");
  }

  const data = readForm();
  if (!data.name) return toast("Give the food a name", "error");
  if (!data.mealTypes.length) return toast("Pick at least one meal type", "error");
  if (!data.ingredients.length) return toast("Add at least one ingredient", "error");
  if (data.ingredients.some((item) => !(item.qty > 0))) return toast("Every ingredient needs a quantity above zero", "error");

  const form = new FormData();
  form.append("data", JSON.stringify(data));
  if (photo.pendingFile) form.append("image", photo.pendingFile);
  if (state.editingId && $("#fRemoveImage").checked && !photo.pendingFile) form.append("removeImage", "true");

  const button = $("#saveBtn");
  const label = button.textContent;
  button.disabled = true;
  button.textContent = "Saving…";
  try {
    if (state.editingId) await call(`/api/admin/foods/${state.editingId}`, "PUT", form);
    else await call("/api/admin/foods", "POST", form);
    toast(state.editingId ? "Food updated" : "Food added");
    resetForm();
    await loadFoods();
  } catch (error) {
    toast(error.message, "error");
  } finally {
    button.disabled = false;
    button.textContent = label;
  }
  return undefined;
}

function getFilteredFoods() {
  const q = state.query;
  if (!q) return state.foods;
  return state.foods.filter((food) =>
    food.name.toLowerCase().includes(q) ||
    food.mealTypes.some((m) => m.includes(q)) ||
    food.allergens.some((a) => a.includes(q)) ||
    (food.description || "").toLowerCase().includes(q)
  );
}

function renderFoods() {
  const list = getFilteredFoods();
  const total = state.foods.length;
  $("#foodCount").textContent = total ? (list.length === total ? String(total) : `${list.length}/${total}`) : "";

  if (!list.length) {
    $("#foodList").innerHTML = total
      ? `<p class="empty-note">No foods match "${esc(state.query)}".</p>`
      : `<p class="empty-note">No foods yet. Add the first one on the left.</p>`;
    return;
  }

  $("#foodList").innerHTML = list.map((food) => `
    <article class="food-item${food.active ? "" : " hidden-food"}">
      <div class="food-thumb">
        ${food.imageUrl ? `<img loading="lazy" alt="" src="${esc(BACKEND_URL + food.imageUrl)}">` : `<span>No photo</span>`}
      </div>
      <div class="food-info">
        <div class="food-name-row">
          <span class="status-dot${food.active ? "" : " off"}" title="${food.active ? "Visible" : "Hidden"}"></span>
          <span class="food-name">${esc(food.name)}</span>
        </div>
        <div class="food-meta">
          ${esc(food.mealTypes.join(", "))} · ${food.nutrition.calories} kcal · ${peso.format(food.costPerServing)}
        </div>
        ${food.allergens.length ? `
          <div class="food-tags">
            ${food.allergens.map((a) => `<span class="tag allergen-tag">${esc(a)}</span>`).join("")}
          </div>` : ""}
      </div>
      <div class="food-item-actions">
        <button class="icon-btn" type="button" data-edit="${esc(food.id)}" title="Edit" aria-label="Edit ${esc(food.name)}">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
        </button>
        <button class="icon-btn danger-icon" type="button" data-delete="${esc(food.id)}" title="Delete" aria-label="Delete ${esc(food.name)}">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/></svg>
        </button>
      </div>
    </article>`).join("");
}

async function loadFoods() {
  state.foods = await call("/api/admin/foods");
  renderFoods();
}

async function handleListClick(event) {
  const edit = event.target.closest("[data-edit]");
  const remove = event.target.closest("[data-delete]");

  if (edit) {
    const food = state.foods.find((item) => item.id === edit.dataset.edit);
    if (food) editFood(food);
    return;
  }
  if (remove) {
    const food = state.foods.find((item) => item.id === remove.dataset.delete);
    if (!food || !window.confirm(`Delete "${food.name}" and its photo? This cannot be undone.`)) return;
    try {
      await call(`/api/admin/foods/${food.id}`, "DELETE");
      if (state.editingId === food.id) resetForm();
      toast("Food deleted");
      await loadFoods();
    } catch (error) {
      toast(error.message, "error");
    }
  }
}

$("#foodForm").addEventListener("submit", handleSubmit);
$("#resetBtn").addEventListener("click", resetForm);
$("#aiFillBtn").addEventListener("click", handleAIFill);
$("#addIngBtn").addEventListener("click", () => $("#ingRows").appendChild(ingredientRow()));
$("#foodSearch").addEventListener("input", (event) => {
  state.query = event.target.value.trim().toLowerCase();
  renderFoods();
});

$("#ingRows").addEventListener("input", updateCost);
$("#ingRows").addEventListener("click", (event) => {
  const button = event.target.closest("[data-remove]");
  if (!button) return;
  button.closest(".ing-row").remove();
  if (!$$(".ing-row").length) $("#ingRows").appendChild(ingredientRow());
  updateCost();
});

$("#fImage").addEventListener("change", (event) => {
  const picked = event.target.files[0];
  if (!picked) return;

  if (!/^image\/(jpeg|png|webp)$/.test(picked.type)) {
    event.target.value = "";
    return toast("Pick a JPG, PNG or WebP image", "error");
  }
  if (picked.size > MAX_IMAGE_MB * 1024 * 1024) {
    event.target.value = "";
    return toast(`That picture is over ${MAX_IMAGE_MB} MB. Pick a smaller one.`, "error");
  }

  clearPending();
  photo.sourceUrl = URL.createObjectURL(picked);
  event.target.value = "";
  openCrop(photo.sourceUrl);
  return undefined;
});

$("#adjustPhotoBtn").addEventListener("click", () => {
  if (!photo.sourceUrl) return;
  openCrop(photo.sourceUrl);
});

const cropCanvas = $("#cropCanvas");

cropCanvas.addEventListener("pointerdown", (event) => {
  if (!crop.img) return;
  crop.drag = { x: event.clientX, y: event.clientY, offX: crop.offsetX, offY: crop.offsetY };
  cropCanvas.setPointerCapture(event.pointerId);
  cropCanvas.style.cursor = "grabbing";
});

cropCanvas.addEventListener("pointermove", (event) => {
  if (!crop.drag) return;
  const rect = cropCanvas.getBoundingClientRect();
  const scaleX = cropCanvas.width / rect.width;
  const scaleY = cropCanvas.height / rect.height;
  crop.offsetX = crop.drag.offX + (event.clientX - crop.drag.x) * scaleX;
  crop.offsetY = crop.drag.offY + (event.clientY - crop.drag.y) * scaleY;
  clampCrop();
  drawCrop();
});

function endDrag(event) {
  if (!crop.drag) return;
  crop.drag = null;
  cropCanvas.style.cursor = "grab";
  try { cropCanvas.releasePointerCapture(event.pointerId); } catch {}
}
cropCanvas.addEventListener("pointerup", endDrag);
cropCanvas.addEventListener("pointercancel", endDrag);

$("#cropZoom").addEventListener("input", (event) => {
  crop.zoom = Number(event.target.value);
  clampCrop();
  drawCrop();
});

$("#cropResetBtn").addEventListener("click", () => {
  crop.zoom = 1;
  crop.offsetX = 0;
  crop.offsetY = 0;
  $("#cropZoom").value = "1";
  clampCrop();
  drawCrop();
});

$("#cropCancelBtn").addEventListener("click", () => {
  if (!photo.pendingFile) {
    clearPending();
    refreshPhotoUI();
  }
  closeCrop();
});

$("#cropCloseBtn").addEventListener("click", () => {
  $("#cropCancelBtn").click();
});

$("#cropApplyBtn").addEventListener("click", async () => {
  if (!crop.img) return;
  try {
    const file = await exportCrop();
    revoke(photo.pendingUrl);
    photo.pendingFile = file;
    photo.pendingUrl = URL.createObjectURL(file);
    $("#fRemoveImage").checked = false;
    refreshPhotoUI();
    closeCrop();
  } catch (error) {
    toast("Could not prepare the photo", "error");
  }
});

$("#fRemoveImage").addEventListener("change", () => refreshPhotoUI());

$("#foodList").addEventListener("click", handleListClick);

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !$("#cropModal").hidden) $("#cropCancelBtn").click();
});

async function load() {
  if (demoMode) {
    $("#foodList").innerHTML = '<p class="empty-note">Demo mode: set BACKEND_URL to manage foods.</p>';
    $("#saveBtn").disabled = true;
    return;
  }
  try {
    await loadFoods();
  } catch (error) {
    toast(error.message || "Could not load foods", "error");
  }
}

return { load, reset: resetForm };
})();

$("#googleSignIn").addEventListener("click", handleGoogleSignIn);
$("#signOutBtn").addEventListener("click", () => signOut(auth));
$("#deniedSignOut").addEventListener("click", () => signOut(auth));
$("#menuBtn").addEventListener("click", openMenu);
$("#overlay").addEventListener("click", closeMenu);
$("#refreshBtn").addEventListener("click", async () => {
  await refresh();
  if (state.page === "foods") await foodsPage.load();
  toast("Data refreshed");
});

$$(".nav-item").forEach((item) => item.addEventListener("click", () => setPage(item.dataset.page)));

$("#filterTabs").addEventListener("click", (event) => {
  const tab = event.target.closest(".tab");
  if (!tab) return;
  state.filter = tab.dataset.filter;
  renderReports();
});

$("#reportsBody").addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  handleReview(button.dataset.id, button.dataset.action);
});

$("#refreshInsightsBtn").addEventListener("click", async () => {
  insight.key = "";
  await loadMarkets();
  if (!insight.key) toast("Add prices in at least two markets to compare them", "error");
});
$("#marketTabs").addEventListener("click", (event) => {
  const tab = event.target.closest(".tab");
  if (tab) setTab(tab.dataset.tab);
});
$("#marketSelect").addEventListener("change", (event) => {
  state.market = event.target.value;
  $("#itemSearch").value = "";
  renderMarkets();
});
$("#itemSearch").addEventListener("input", renderMarkets);
$("#marketBody").addEventListener("input", (event) => {
  const row = findRow(event.target);
  if (!row) return;
  const original = row.price === null ? "" : String(row.price);
  const changed = event.target.value !== original;
  if (changed) state.drafts.set(draftKey(row), event.target.value);
  else state.drafts.delete(draftKey(row));
  $("[data-price='save']", event.target.closest("tr")).disabled = !changed || event.target.value === "";
});
$("#marketBody").addEventListener("keydown", (event) => {
  if (event.key !== "Enter" || !event.target.matches(".price-input")) return;
  const row = findRow(event.target);
  if (row && state.drafts.has(draftKey(row))) savePrice(row);
});
$("#marketBody").addEventListener("click", (event) => {
  const button = event.target.closest("button[data-price]");
  const row = button && findRow(button);
  if (!row) return;
  if (button.dataset.price === "save") savePrice(row);
  else deletePrice(row);
});
$("#addItemForm").addEventListener("submit", handleAddItem);
$("#addMarketToggle").addEventListener("click", () => toggleAddMarket($("#addMarketForm").hidden));
$("#addMarketForm").addEventListener("submit", handleAddMarket);
$("#cancelMarketBtn").addEventListener("click", () => toggleAddMarket(false));
$("#newMarket").addEventListener("keydown", (event) => {
  if (event.key === "Escape") toggleAddMarket(false);
});
$("#generateBtn").addEventListener("click", handleGenerateSummary);
$("#saveSummaryBtn").addEventListener("click", handleSaveSummary);
$("#copySummaryBtn").addEventListener("click", handleCopySummary);

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    showScreen("auth");
    return;
  }
  showScreen("loading");
  try {
    const token = await user.getIdTokenResult();
    const isAdmin = token.claims.admin === true;
    if (!isAdmin && !demoMode) {
      $("#deniedText").textContent = `${user.email || "This account"} does not have admin access.`;
      showScreen("denied");
      return;
    }
    renderUser(user);
    foodsPage.reset();
    $("#demoBanner").hidden = !demoMode;
    showScreen("app");
    setPage(state.page);
    await refresh();
  } catch (error) {
    showScreen("auth");
    toast("Could not verify your account", "error");
  }
});