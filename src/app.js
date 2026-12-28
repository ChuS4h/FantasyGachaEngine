import { GachaEngine } from "./gacha-engine.js";
import { demoConfig } from "../data/demo-data.js";
import { SaveManager } from "./save-manager.js";

const KEY = "astral-archive-save";
const el = id => document.getElementById(id);
const banners = demoConfig.banners;
const saveManager = new SaveManager();
let activeBannerId = banners[0].id;
let engine = new GachaEngine(demoConfig, activeBannerId);
const defaults = () => ({
  saveVersion: 1,
  bannerStates: Object.fromEntries(banners.map(b => [b.id, new GachaEngine(demoConfig, b.id).createState()])),
  collection: {}, history: [], currency: 1600
});
function normalizeSave(raw) {
  const base = defaults();
  if (!raw || typeof raw !== "object") return base;
  const migrated = { ...base, ...raw, saveVersion: 1 };
  migrated.bannerStates = { ...base.bannerStates, ...(raw.bannerStates || {}) };
  if (raw.state && !raw.bannerStates) migrated.bannerStates[banners[0].id] = raw.state;
  for (const banner of banners) {
    const state = migrated.bannerStates[banner.id];
    if (!state || typeof state !== "object") migrated.bannerStates[banner.id] = base.bannerStates[banner.id];
    else migrated.bannerStates[banner.id] = {
      ...base.bannerStates[banner.id], ...state, bannerId: banner.id,
      pityCount: Math.max(0, Number(state.pityCount) || 0),
      totalPulls: Math.max(0, Number(state.totalPulls) || 0),
      guaranteedFeatured: Boolean(state.guaranteedFeatured)
    };
  }
  migrated.collection = raw.collection && typeof raw.collection === "object" ? raw.collection : {};
  migrated.history = Array.isArray(raw.history) ? raw.history.slice(0, 100) : [];
  migrated.currency = Number.isFinite(raw.currency) && raw.currency >= 0 ? raw.currency : 1600;
  return migrated;
}
let player = defaults();
let saveTimer;
let saveStatus = "Loading save…";
function setSaveStatus(message) {
  saveStatus = message;
  const status = el("save-status");
  if (status) status.textContent = message;
}
async function save() {
  clearTimeout(saveTimer);
  try {
    await saveManager.save(player);
    setSaveStatus("Saved locally · " + saveManager.mode);
  } catch (error) {
    setSaveStatus("Save failed · export a backup");
    alert(error.message);
  }
}
function activeBanner() { return banners.find(b => b.id === activeBannerId); }
function activeState() { return player.bannerStates[activeBannerId]; }

function render() {
  const banner = activeBanner();
  el("currency").textContent = player.currency.toLocaleString();
  el("pity").textContent = activeState().pityCount;
  el("banner-name").textContent = banner.name.toUpperCase();
  el("banner-subtitle").textContent = banner.subtitle;
  el("featured-name").textContent = banner.featured[0]?.name.toUpperCase() ?? "NO FEATURED REWARD";
  el("featured-label").textContent = "FEATURED: " + (banner.featured[0]?.name ?? "None");
  el("hard-pity").textContent = banner.pity.enabled ? banner.pity.hardPity : "OFF";
  el("featured-rate").textContent = Math.round((banner.featuredChance ?? 0) * 100) + "%";
  el("banner-select").innerHTML = banners.map(b => '<option value="' + b.id + '">' + b.name + '</option>').join("");
  el("banner-select").value = activeBannerId;
  const all = Object.values(demoConfig.pool).flat().concat(...banners.map(b => b.featured));
  el("collection-grid").innerHTML = Object.entries(player.collection).length ? Object.entries(player.collection).map(([id,n]) => {
    const x = all.find(a => a.id === id);
    const rarity = demoConfig.rates.find(r => (demoConfig.pool[r.id] || []).some(a => a.id === id) || banners.some(b => b.featuredRarity === r.id && b.featured.some(a => a.id === id)));
    return '<article class="card"><span class="emoji">' + (x?.emoji || "✦") + '</span><small>' + (rarity?.name || "Unknown") + ' · OWNED ×' + n + '</small><h3>' + (x?.name || id) + '</h3><p class="muted">' + (x?.element || "") + '</p></article>';
  }).join("") : '<p class="muted">Your codex is empty. Make your first summon.</p>';
  el("history-list").innerHTML = player.history.length ? player.history.map(x => '<div class="row"><span>' + (x.emoji || "✦") + ' ' + x.name + '<small class="history-banner">' + (banners.find(b => b.id === x.bannerId)?.name || x.bannerId) + '</small></span><b>' + x.rarityName + '</b></div>').join("") : '<p class="muted">No summon records yet.</p>';
  el("rates").innerHTML = demoConfig.rates.map(r => '<div class="row"><span>' + r.name + '</span><b>' + r.rate + '%</b></div>').join("");
  const p = banner.pity;
  el("pity-config").innerHTML = [["Banner",banner.name],["Enabled",p.enabled ? "Yes" : "No"],["Soft pity",p.softPity],["Hard pity",p.hardPity],["Pity rarity",p.guaranteedRarity],["Pity on this banner",activeState().pityCount]].map(x => '<div class="row"><span>' + x[0] + '</span><b>' + x[1] + '</b></div>').join("");
  setSaveStatus(saveStatus);
}
async function summon(count) {
  const cost = count * 160;
  if (player.currency < cost) { alert("Not enough Astral Shards."); return; }
  try {
    const result = engine.summon(activeState(), count);
    player.bannerStates[activeBannerId] = result.state;
    player.currency -= cost;
    for (const item of result.results) { player.collection[item.id] = (player.collection[item.id] || 0) + 1; player.history.unshift(item); }
    player.history = player.history.slice(0, 100);
    render();
    await save();
    el("results").innerHTML = result.results.map(x => '<div class="result"><span class="emoji">' + x.emoji + '</span><b>' + x.name + '</b><small>' + x.rarityName + (x.featured ? ' · FEATURED' : '') + (x.hardPity ? ' · HARD PITY' : '') + '</small></div>').join("");
    el("modal").classList.remove("hidden");
  } catch (error) { alert("Summon failed: " + error.message); }
}
document.querySelectorAll("[data-view]").forEach(button => button.addEventListener("click", () => {
  document.querySelectorAll("nav button").forEach(x => x.classList.toggle("active", x === button));
  document.querySelectorAll(".view").forEach(x => x.classList.toggle("active", x.id === button.dataset.view));
}));
el("banner-select").addEventListener("change", event => { activeBannerId = event.target.value; engine = new GachaEngine(demoConfig, activeBannerId); render(); });
el("one").onclick = () => summon(1);
el("ten").onclick = () => summon(10);
el("export-save").onclick = () => {
  try { saveManager.exportFile(player); setSaveStatus("Backup exported"); }
  catch (error) { alert(error.message); }
};
el("import-save").onclick = () => el("backup-file").click();
el("backup-file").addEventListener("change", async event => {
  const file = event.target.files?.[0];
  if (!file) return;
  if (!confirm("Importing a backup will replace the current local progress. Export your current save first if you want to keep it. Continue?")) { event.target.value = ""; return; }
  try {
    player = normalizeSave(await saveManager.importFile(file));
    render();
    setSaveStatus("Backup restored successfully");
    alert("Backup restored.");
  } catch (error) { alert("Import failed: " + error.message); }
  event.target.value = "";
});
el("close").onclick = el("done").onclick = () => el("modal").classList.add("hidden");
el("modal").addEventListener("click", event => { if (event.target.id === "modal") el("modal").classList.add("hidden"); });

async function start() {
  const mode = await saveManager.init();
  const loaded = await saveManager.load();
  player = normalizeSave(loaded);
  render();
  setSaveStatus((loaded ? "Save loaded" : "New save created") + " · " + mode);
  await save();
}
start().catch(error => {
  console.error(error);
  player = defaults();
  render();
  setSaveStatus("Storage initialization failed");
});
