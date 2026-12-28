import { GachaEngine } from "./gacha-engine.js";
import { demoConfig } from "../data/demo-data.js";
import { SaveManager } from "./save-manager.js";

const el = id => document.getElementById(id);
const saveManager = new SaveManager();
let config = structuredClone(demoConfig);
let activeBannerId = config.banners[0].id;
let engine = new GachaEngine(config, activeBannerId);
const defaults = () => ({
  saveVersion: 1,
  bannerStates: Object.fromEntries(config.banners.map(b => [b.id, new GachaEngine(config, b.id).createState()])),
  collection: {}, history: [], currency: 1600,
  rewardState: { lastDailyClaim: null, dailyPulls: 0, lastQuestClaim: null }
});
function normalizeSave(raw) {
  const base = defaults();
  if (!raw || typeof raw !== "object") return base;
  const migrated = { ...base, ...raw, saveVersion: 1 };
  migrated.bannerStates = { ...base.bannerStates, ...(raw.bannerStates || {}) };
  if (raw.state && !raw.bannerStates) migrated.bannerStates[config.banners[0].id] = raw.state;
  for (const banner of config.banners) {
    const state = migrated.bannerStates[banner.id];
    migrated.bannerStates[banner.id] = state && typeof state === "object" ? {
      ...new GachaEngine(config, banner.id).createState(), ...state, bannerId: banner.id,
      pityCount: Math.max(0, Number(state.pityCount) || 0),
      totalPulls: Math.max(0, Number(state.totalPulls) || 0),
      guaranteedFeatured: Boolean(state.guaranteedFeatured)
    } : new GachaEngine(config, banner.id).createState();
  }
  migrated.collection = raw.collection && typeof raw.collection === "object" ? raw.collection : {};
  migrated.rewardState = { ...base.rewardState, ...(raw.rewardState || {}) };
  migrated.rewardState.dailyPulls = Math.max(0, Number(migrated.rewardState.dailyPulls) || 0);
  migrated.history = Array.isArray(raw.history) ? raw.history.slice(0, 100) : [];
  migrated.currency = Number.isFinite(raw.currency) && raw.currency >= 0 ? raw.currency : 1600;
  return migrated;
}
let player = defaults();
let saveStatus = "Loading save…";
let inventoryCategory = "all";
let selectedInventoryId = null;
function status(message) { saveStatus = message; if (el("save-status")) el("save-status").textContent = message; }
async function save() {
  try { await saveManager.save(player); status("Saved locally · " + saveManager.mode); }
  catch (error) { status("Save failed · export a backup"); alert(error.message); }
}
async function saveContent() {
  try { await saveManager.saveContent(config); status("Content saved locally · " + saveManager.mode); }
  catch (error) { alert("Could not save content: " + error.message); }
}
function activeBanner() { return config.banners.find(b => b.id === activeBannerId) || config.banners[0]; }
function activeState() { return player.bannerStates[activeBannerId]; }
function escapeHtml(value) { return String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function rebuildEngine() {
  activeBannerId = config.banners.some(b => b.id === activeBannerId) ? activeBannerId : config.banners[0].id;
  for (const b of config.banners) if (!player.bannerStates[b.id]) player.bannerStates[b.id] = new GachaEngine(config, b.id).createState();
  engine = new GachaEngine(config, activeBannerId);
}
function renderInventory(all) {
  const owned = Object.entries(player.collection).map(([id,count]) => {
    const found = all.find(item => item.id === id);
    if (!found) return null;
    const banner = config.banners.find(b => (b.featured || []).some(x => x.id === id));
    const rarity = banner ? config.rates.find(r => r.id === banner.featuredRarity) : config.rates.find(r => (config.pool[r.id] || []).some(x => x.id === id));
    return { ...found, count, rarityId: rarity?.id || "common", rarityName: rarity?.name || "Common", category: found.category || "character" };
  }).filter(Boolean);
  const query = (el("inventory-search")?.value || "").trim().toLowerCase();
  const rarityFilter = el("inventory-rarity")?.value || "all";
  const visible = owned.filter(item => (inventoryCategory === "all" || item.category === inventoryCategory) && (rarityFilter === "all" || item.rarityId === rarityFilter) && (item.name || "").toLowerCase().includes(query));
  el("collection-grid").innerHTML = visible.length ? visible.map(item =>
    '<button class="inventory-item rarity-' + escapeHtml(item.rarityId) + (selectedInventoryId === item.id ? ' selected' : '') + '" data-item-id="' + escapeHtml(item.id) + '">' +
    (item.imageUrl ? '<img src="' + escapeHtml(item.imageUrl) + '" alt="' + escapeHtml(item.name) + '" loading="lazy">' : '<span class="inventory-fallback">' + escapeHtml(item.emoji || "✦") + '</span>') +
    '<span class="inventory-item-info"><b>' + escapeHtml(item.name) + '</b><small>' + escapeHtml(item.rarityName.toUpperCase()) + ' · ×' + item.count + '</small></span></button>'
  ).join("") : '<p class="muted inventory-empty">No matching items yet. Try another category or summon.</p>';
  document.querySelectorAll("[data-category]").forEach(button => button.classList.toggle("active", button.dataset.category === inventoryCategory));
  const selected = owned.find(item => item.id === selectedInventoryId) || visible[0];
  if (selected) {
    selectedInventoryId = selected.id;
    el("inventory-detail").innerHTML = '<div class="detail-art rarity-' + escapeHtml(selected.rarityId) + '">' +
      (selected.imageUrl ? '<img src="' + escapeHtml(selected.imageUrl) + '" alt="' + escapeHtml(selected.name) + '">' : '<span class="detail-fallback">' + escapeHtml(selected.emoji || "✦") + '</span>') + '</div>' +
      '<p class="eyebrow">' + escapeHtml(selected.rarityName) + ' · ' + escapeHtml(selected.category) + '</p><h2>' + escapeHtml(selected.name) + '</h2>' +
      '<p class="muted">' + escapeHtml(selected.element || "Unclassified") + '</p><p>' + escapeHtml(selected.description || "No description has been added yet.") + '</p><div class="detail-owned">OWNED <b>×' + selected.count + '</b></div>';
  } else el("inventory-detail").innerHTML = '<p class="muted">Select an item to inspect its details.</p>';
}

function localDateKey() {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth()+1).padStart(2,"0"), String(d.getDate()).padStart(2,"0")].join("-");
}
function resetDailyRewardsIfNeeded() {
  const today = localDateKey();
  if (player.rewardState.lastDailyClaim !== today) player.rewardState.dailyPulls = 0;
  if (player.rewardState.lastQuestClaim !== today) player.rewardState.lastQuestClaim = null;
}
async function claimDailyReward() {
  resetDailyRewardsIfNeeded();
  const today = localDateKey();
  if (player.rewardState.lastDailyClaim === today) return alert("Daily reward already claimed. Come back tomorrow!");
  player.rewardState.lastDailyClaim = today;
  player.currency += 300;
  render(); await save();
  alert("Daily reward claimed: +300 Astral Shards!");
}
async function claimPullQuest() {
  resetDailyRewardsIfNeeded();
  if (player.rewardState.dailyPulls < 10) return alert("Complete 10 summons today to claim this quest.");
  if (player.rewardState.lastQuestClaim === localDateKey()) return alert("Today's quest reward has already been claimed.");
  player.rewardState.lastQuestClaim = localDateKey();
  player.currency += 500;
  render(); await save();
  alert("Quest completed: +500 Astral Shards!");
}
async function grantTestShards() {
  const amount = Number(el("admin-shards").value);
  if (!Number.isInteger(amount) || amount < 1 || amount > 1000000) return alert("Enter a whole number from 1 to 1,000,000.");
  player.currency += amount;
  el("admin-shards").value = "";
  render(); await save();
  alert("Added " + amount.toLocaleString() + " test shards.");
}
function render() {
  rebuildEngine();
  const banner = activeBanner();
  el("currency").textContent = player.currency.toLocaleString();
  resetDailyRewardsIfNeeded();
  const today = localDateKey();
  el("daily-reward-status").textContent = player.rewardState.lastDailyClaim === today ? "CLAIMED TODAY" : "READY TO CLAIM";
  el("daily-reward").disabled = player.rewardState.lastDailyClaim === today;
  el("quest-progress").textContent = Math.min(player.rewardState.dailyPulls,10) + " / 10 summons today";
  el("quest-reward").disabled = player.rewardState.dailyPulls < 10 || player.rewardState.lastQuestClaim === today;
  el("quest-status").textContent = player.rewardState.lastQuestClaim === today ? "CLAIMED TODAY" : "REWARD: 500 SHARDS";

  el("pity").textContent = activeState().pityCount;
  el("banner-name").textContent = banner.name.toUpperCase();
  el("banner-subtitle").textContent = banner.subtitle;
  el("featured-name").textContent = banner.featured[0]?.name.toUpperCase() ?? "NO FEATURED REWARD";
  el("featured-label").textContent = "FEATURED: " + (banner.featured[0]?.name ?? "None");
  el("hard-pity").textContent = banner.pity.enabled ? banner.pity.hardPity : "OFF";
  el("featured-rate").textContent = Math.round((banner.featuredChance ?? 0) * 100) + "%";
  el("banner-select").innerHTML = config.banners.map(b => '<option value="' + escapeHtml(b.id) + '">' + escapeHtml(b.name) + '</option>').join("");
  el("banner-select").value = activeBannerId;
  const all = Object.values(config.pool).flat().concat(...config.banners.map(b => b.featured || []));
  renderInventory(all);
  el("history-list").innerHTML = player.history.length ? player.history.map(x => '<div class="row"><span>' + escapeHtml(x.emoji || "✦") + ' ' + escapeHtml(x.name) + '<small class="history-banner">' + escapeHtml(config.banners.find(b => b.id === x.bannerId)?.name || x.bannerId) + '</small></span><b>' + escapeHtml(x.rarityName) + '</b></div>').join("") : '<p class="muted">No summon records yet.</p>';
  el("rates").innerHTML = config.rates.map(r => '<div class="row"><span>' + escapeHtml(r.name) + '</span><b>' + r.rate + '%</b></div>').join("");
  const p = banner.pity;
  el("pity-config").innerHTML = [["Banner",banner.name],["Enabled",p.enabled ? "Yes" : "No"],["Soft pity",p.softPity],["Hard pity",p.hardPity],["Pity rarity",p.guaranteedRarity],["Pity on this banner",activeState().pityCount]].map(x => '<div class="row"><span>' + escapeHtml(x[0]) + '</span><b>' + escapeHtml(x[1]) + '</b></div>').join("");
  renderEditor();
  if (el("save-status")) el("save-status").textContent = saveStatus;
}
async function summon(count) {
  const cost = count * 160;
  if (player.currency < cost) { alert("Not enough Astral Shards."); return; }
  try {
    const result = engine.summon(activeState(), count);
    player.bannerStates[activeBannerId] = result.state;
    player.currency -= cost;
    resetDailyRewardsIfNeeded();
    player.rewardState.dailyPulls += count;
    for (const item of result.results) { player.collection[item.id] = (player.collection[item.id] || 0) + 1; player.history.unshift(item); }
    player.history = player.history.slice(0, 100);
    render(); await save();
    el("results").innerHTML = result.results.map(x => '<div class="result rarity-' + escapeHtml(x.rarityId) + (x.featured ? ' featured-result' : '') + '"><span class="emoji">' + escapeHtml(x.emoji) + '</span><b>' + escapeHtml(x.name) + '</b><small>' + escapeHtml(x.rarityName) + (x.featured ? ' · FEATURED' : '') + (x.hardPity ? ' · HARD PITY' : '') + '</small></div>').join("");
    el("modal").classList.remove("hidden");
  } catch (error) { alert("Summon failed: " + error.message); }
}
function renderEditor() {
  const select = el("edit-banner");
  if (!select) return;
  const selected = select.value || activeBannerId;
  select.innerHTML = config.banners.map(b => '<option value="' + escapeHtml(b.id) + '">' + escapeHtml(b.name) + '</option>').join("");
  select.value = config.banners.some(b => b.id === selected) ? selected : config.banners[0].id;
  const banner = config.banners.find(b => b.id === select.value);
  if (banner) {
    el("edit-banner-name").value = banner.name;
    el("edit-banner-subtitle").value = banner.subtitle;
    el("edit-soft-pity").value = banner.pity.softPity ?? "";
    el("edit-hard-pity").value = banner.pity.hardPity ?? "";
    el("edit-featured-chance").value = Math.round((banner.featuredChance ?? .5) * 100);
    el("edit-featured-name").value = banner.featured[0]?.name || "";
    el("edit-featured-emoji").value = banner.featured[0]?.emoji || "✨";
  }
  const rarity = el("character-rarity");
  rarity.innerHTML = config.rates.map(r => '<option value="' + escapeHtml(r.id) + '">' + escapeHtml(r.name) + '</option>').join("");
  const list = [];
  for (const r of config.rates) for (const c of config.pool[r.id] || []) list.push({ ...c, rarityId:r.id, featured:false });
  for (const b of config.banners) for (const c of b.featured || []) list.push({ ...c, rarityId:b.featuredRarity, featured:true, bannerName:b.name });
  el("content-list").innerHTML = list.map(c => '<div class="row editor-row"><span>' + escapeHtml(c.emoji) + ' ' + escapeHtml(c.name) + '<small>' + escapeHtml(c.rarityId) + (c.featured ? ' · featured / ' + escapeHtml(c.bannerName) : '') + '</small></span><b>' + escapeHtml(c.element || "") + '</b></div>').join("") || '<p class="muted">No characters yet.</p>';
}
function slug(value) { return value.toLowerCase().trim().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,""); }
document.querySelectorAll("[data-view]").forEach(button => button.addEventListener("click", () => {
  document.querySelectorAll("nav button").forEach(x => x.classList.toggle("active", x === button));
  document.querySelectorAll(".view").forEach(x => x.classList.toggle("active", x.id === button.dataset.view));
}));
el("banner-select").addEventListener("change", event => { activeBannerId = event.target.value; rebuildEngine(); render(); });
el("one").onclick = () => summon(1); el("ten").onclick = () => summon(10);
el("daily-reward").onclick = claimDailyReward;
el("quest-reward").onclick = claimPullQuest;
el("grant-shards").onclick = grantTestShards;
el("inventory-tabs").addEventListener("click", event => { const button = event.target.closest("[data-category]"); if (!button) return; inventoryCategory = button.dataset.category; render(); });
el("inventory-search").addEventListener("input", () => render());
el("inventory-rarity").addEventListener("change", () => render());
el("collection-grid").addEventListener("click", event => { const button = event.target.closest("[data-item-id]"); if (!button) return; selectedInventoryId = button.dataset.itemId; render(); });
el("edit-banner").addEventListener("change", renderEditor);
el("banner-form").addEventListener("submit", async event => {
  event.preventDefault();
  const b = config.banners.find(x => x.id === el("edit-banner").value);
  if (!b) return;
  const soft = Number(el("edit-soft-pity").value), hard = Number(el("edit-hard-pity").value), chance = Number(el("edit-featured-chance").value);
  if (!el("edit-banner-name").value.trim() || !el("edit-featured-name").value.trim() || !Number.isInteger(hard) || hard < 1 || !Number.isInteger(soft) || soft < 1 || soft > hard || !Number.isFinite(chance) || chance < 0 || chance > 100) return alert("Check banner name, featured name, pity values and chance (0–100%).");
  b.name = el("edit-banner-name").value.trim(); b.subtitle = el("edit-banner-subtitle").value.trim();
  b.pity = { ...b.pity, enabled:true, softPity:soft, hardPity:hard, guaranteedRarity:b.featuredRarity, softPityIncrease:b.pity.softPityIncrease ?? 5 };
  b.featuredChance = chance / 100;
  if (b.featured[0]) { b.featured[0].name = el("edit-featured-name").value.trim(); b.featured[0].emoji = el("edit-featured-emoji").value.trim() || "✨"; }
  await saveContent(); render();
});
el("new-banner").onclick = async () => {
  const name = prompt("New banner name:");
  if (!name?.trim()) return;
  const id = slug(name);
  if (!id || config.banners.some(b => b.id === id)) return alert("Banner name is invalid or already exists.");
  const rarity = config.rates.find(r => r.id === "legendary") || config.rates.at(-1);
  const banner = { id, name:name.trim(), subtitle:"A new adventure awaits.", featuredRarity:rarity.id, featuredChance:.5, featured:[{id:id+"-featured",name:"New Featured Hero",emoji:"✨",element:"Arcane",weight:1}], pity:{enabled:true,softPity:70,hardPity:90,guaranteedRarity:rarity.id,softPityIncrease:5} };
  try { new GachaEngine({ ...config, banners:[...config.banners,banner] }, id); } catch(e) { return alert(e.message); }
  config.banners.push(banner); player.bannerStates[id] = new GachaEngine(config,id).createState();
  activeBannerId = id; rebuildEngine(); await saveContent(); await save(); render();
};
el("delete-banner").onclick = async () => {
  if (config.banners.length <= 1) return alert("At least one banner must remain.");
  const id = el("edit-banner").value;
  const b = config.banners.find(x => x.id === id);
  if (!b || !confirm('Delete banner "' + b.name + '"? Its pity state is also removed.')) return;
  config.banners = config.banners.filter(x => x.id !== id); delete player.bannerStates[id];
  activeBannerId = config.banners[0].id; rebuildEngine(); await saveContent(); await save(); render();
};
el("character-form").addEventListener("submit", async event => {
  event.preventDefault();
  const name = el("character-name").value.trim(), rarity = el("character-rarity").value;
  const id = slug(name);
  if (!id || !name) return alert("Enter a valid character name.");
  if (Object.values(config.pool).flat().some(c => c.id === id) || config.banners.some(b => b.featured.some(c => c.id === id))) return alert("A character with this name/ID already exists.");
  config.pool[rarity] ||= [];
  config.pool[rarity].push({ id, name, emoji:el("character-emoji").value.trim() || "✨", element:el("character-element").value.trim() || "Unknown" });
  await saveContent(); event.target.reset(); render();
});
el("export-save").onclick = () => { try { saveManager.exportFile(player); status("Backup exported"); } catch(e) { alert(e.message); } };
el("import-save").onclick = () => el("backup-file").click();
el("backup-file").addEventListener("change", async event => {
  const file = event.target.files?.[0]; if (!file) return;
  if (!confirm("Importing a backup replaces current local progress. Export first if needed. Continue?")) { event.target.value=""; return; }
  try { player = normalizeSave(await saveManager.importFile(file)); render(); status("Backup restored successfully"); alert("Backup restored."); }
  catch(e) { alert("Import failed: " + e.message); }
  event.target.value="";
});
el("close").onclick = el("done").onclick = () => el("modal").classList.add("hidden");
el("modal").addEventListener("click", event => { if (event.target.id === "modal") el("modal").classList.add("hidden"); });
async function start() {
  const mode = await saveManager.init();
  const savedConfig = await saveManager.loadContent();
  if (savedConfig) {
    try { config = validateContent(savedConfig); } catch(e) { console.warn("Saved content invalid; using demo content.",e); }
  }
  const loaded = await saveManager.load();
  player = normalizeSave(loaded); rebuildEngine(); render();
  status((loaded ? "Save loaded" : "New save created") + " · " + mode);
  await save(); if (!savedConfig) await saveContent();
}
function validateContent(value) {
  if (!value || !Array.isArray(value.rates) || !value.pool || !Array.isArray(value.banners) || !value.banners.length) throw new Error("Invalid content configuration.");
  for (const b of value.banners) new GachaEngine(value,b.id);
  return structuredClone(value);
}
start().catch(error => { console.error(error); player=defaults(); render(); status("Storage initialization failed"); });
