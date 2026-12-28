import { GachaEngine } from "./gacha-engine.js";
import { demoConfig } from "../data/demo-data.js";

const KEY = "astral-archive-save";
const el = id => document.getElementById(id);
const banners = demoConfig.banners;
let activeBannerId = banners[0].id;
let engine = new GachaEngine(demoConfig, activeBannerId);
const defaults = () => ({ bannerStates: Object.fromEntries(banners.map(b => [b.id, new GachaEngine(demoConfig, b.id).createState()])), collection: {}, history: [], currency: 1600 });
let player;
try { player = { ...defaults(), ...(JSON.parse(localStorage.getItem(KEY)) || {}) }; } catch { player = defaults(); }
player.bannerStates ||= defaults().bannerStates;
for (const b of banners) player.bannerStates[b.id] ||= new GachaEngine(demoConfig, b.id).createState();
player.collection ||= {}; player.history ||= []; player.currency ??= 1600;
function save() { localStorage.setItem(KEY, JSON.stringify(player)); }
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
}
function summon(count) {
  const cost = count * 160;
  if (player.currency < cost) { alert("Not enough Astral Shards."); return; }
  const result = engine.summon(activeState(), count);
  player.bannerStates[activeBannerId] = result.state;
  player.currency -= cost;
  for (const item of result.results) { player.collection[item.id] = (player.collection[item.id] || 0) + 1; player.history.unshift(item); }
  player.history = player.history.slice(0, 100);
  save(); render();
  el("results").innerHTML = result.results.map(x => '<div class="result"><span class="emoji">' + x.emoji + '</span><b>' + x.name + '</b><small>' + x.rarityName + (x.featured ? ' · FEATURED' : '') + (x.hardPity ? ' · HARD PITY' : '') + '</small></div>').join("");
  el("modal").classList.remove("hidden");
}
document.querySelectorAll("[data-view]").forEach(button => button.addEventListener("click", () => {
  document.querySelectorAll("nav button").forEach(x => x.classList.toggle("active", x === button));
  document.querySelectorAll(".view").forEach(x => x.classList.toggle("active", x.id === button.dataset.view));
}));
el("banner-select").addEventListener("change", event => { activeBannerId = event.target.value; engine = new GachaEngine(demoConfig, activeBannerId); render(); });
el("one").onclick = () => summon(1); el("ten").onclick = () => summon(10);
el("close").onclick = el("done").onclick = () => el("modal").classList.add("hidden");
el("modal").addEventListener("click", event => { if (event.target.id === "modal") el("modal").classList.add("hidden"); });
render();