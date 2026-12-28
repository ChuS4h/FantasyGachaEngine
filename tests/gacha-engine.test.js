import test from "node:test";
import assert from "node:assert/strict";
import { GachaEngine } from "../src/gacha-engine.js";
import { validateRates, rollRarity, rollPool } from "../src/probability.js";
import { weightedPick } from "../src/random.js";

function config(overrides = {}) {
  return {
    rates: [
      { id: "common", name: "Common", rate: 100 },
      { id: "legendary", name: "Legendary", rate: 0 }
    ],
    pool: {
      common: [{ id: "common-one", name: "Common One" }],
      legendary: [{ id: "legendary-one", name: "Legendary One" }]
    },
    banners: [{
      id: "test-banner",
      name: "Test Banner",
      featuredRarity: "legendary",
      featuredChance: 0,
      featured: [{ id: "featured-one", name: "Featured One", weight: 1 }],
      pity: { enabled: true, softPity: 2, hardPity: 3, guaranteedRarity: "legendary", softPityIncrease: 0 }
    }],
    ...overrides
  };
}

test("validates rarity rates totaling exactly 100", () => {
  assert.equal(validateRates([{ id: "a", rate: 60 }, { id: "b", rate: 40 }]), true);
  assert.throws(() => validateRates([{ id: "a", rate: 60 }, { id: "b", rate: 30 }]), /100%/);
  assert.throws(() => validateRates([{ id: "a", rate: -1 }, { id: "b", rate: 101 }]), /non-negative/);
  assert.throws(() => validateRates([{ id: "a", rate: 50 }, { id: "a", rate: 50 }]), /unique/);
});

test("rolls a rarity and reward from configured pools", () => {
  assert.equal(rollRarity([{ id: "common", rate: 100 }], () => 0).id, "common");
  assert.equal(rollPool([{ id: "reward" }], () => 0).id, "reward");
});

test("weighted pick rejects invalid weights", () => {
  assert.throws(() => weightedPick([{ weight: -1 }], () => 0), /Invalid reward weights/);
  assert.throws(() => weightedPick([], () => 0), /empty/);
});

test("hard pity awards the configured rarity at the hard-pity threshold", () => {
  const engine = new GachaEngine(config(), "test-banner", { random: () => 0 });
  let state = engine.createState();
  state = engine.summon(state, 2).state;
  assert.equal(state.pityCount, 2);
  const finalPull = engine.summon(state, 1);
  assert.equal(finalPull.results[0].rarityId, "legendary");
  assert.equal(finalPull.results[0].hardPity, true);
  assert.equal(finalPull.state.pityCount, 0);
});

test("failed featured roll sets guarantee and next featured-rarity pull honors it", () => {
  const cfg = config({
    rates: [{ id: "legendary", name: "Legendary", rate: 100 }, { id: "common", name: "Common", rate: 0 }],
    pool: {
      legendary: [{ id: "off-banner", name: "Off Banner" }],
      common: [{ id: "common-one", name: "Common One" }]
    },
    banners: [{
      id: "test-banner", name: "Test Banner", featuredRarity: "legendary", featuredChance: 0,
      featured: [{ id: "featured-one", name: "Featured One", weight: 1 }],
      pity: { enabled: false }
    }]
  });
  const engine = new GachaEngine(cfg, "test-banner", { random: () => 0 });
  const first = engine.summon(engine.createState(), 1);
  assert.equal(first.results[0].id, "off-banner");
  assert.equal(first.state.guaranteedFeatured, true);
  const second = engine.summon(first.state, 1);
  assert.equal(second.results[0].id, "featured-one");
  assert.equal(second.results[0].featured, true);
  assert.equal(second.state.guaranteedFeatured, false);
});

test("rejects a pity state belonging to another banner", () => {
  const engine = new GachaEngine(config(), "test-banner", { random: () => 0 });
  assert.throws(() => engine.summon({ bannerId: "other-banner", pityCount: 0, totalPulls: 0 }, 1), /different banner/);
});


test("soft pity increases the configured rarity rate and keeps total probability at 100", () => {
  const cfg = config({
    rates: [
      { id: "common", name: "Common", rate: 90 },
      { id: "legendary", name: "Legendary", rate: 10 }
    ],
    banners: [{
      id: "test-banner", name: "Test Banner", featuredRarity: "legendary",
      featuredChance: 0, featured: [],
      pity: { enabled: true, softPity: 2, hardPity: 4, guaranteedRarity: "legendary", softPityIncrease: 5 }
    }]
  });
  const engine = new GachaEngine(cfg, "test-banner", { random: () => 0 });
  const atSoftPity = engine.adjustRates(1, engine.banner.pity);
  const afterSoftPity = engine.adjustRates(2, engine.banner.pity);
  assert.equal(atSoftPity.find(r => r.id === "legendary").rate, 10);
  assert.equal(afterSoftPity.find(r => r.id === "legendary").rate, 15);
  assert.equal(afterSoftPity.reduce((sum, r) => sum + r.rate, 0), 100);
});

test("ten-pull processes ten individual pulls and updates the pull counter", () => {
  const engine = new GachaEngine(config(), "test-banner", { random: () => 0 });
  const result = engine.summon(engine.createState(), 10);
  assert.equal(result.results.length, 10);
  assert.equal(result.state.totalPulls, 10);
  assert.equal(result.results[9].pullNumber, 10);
});

test("pity states remain isolated between banners", () => {
  const cfg = config({
    banners: [
      { id: "banner-a", name: "Banner A", featuredRarity: "legendary", featuredChance: 0, featured: [], pity: { enabled: true, softPity: 2, hardPity: 3, guaranteedRarity: "legendary", softPityIncrease: 0 } },
      { id: "banner-b", name: "Banner B", featuredRarity: "legendary", featuredChance: 0, featured: [], pity: { enabled: true, softPity: 2, hardPity: 3, guaranteedRarity: "legendary", softPityIncrease: 0 } }
    ]
  });
  const a = new GachaEngine(cfg, "banner-a", { random: () => 0 });
  const b = new GachaEngine(cfg, "banner-b", { random: () => 0 });
  const progressedA = a.summon(a.createState(), 2).state;
  const freshB = b.createState();
  assert.equal(progressedA.pityCount, 2);
  assert.equal(freshB.pityCount, 0);
  assert.throws(() => b.summon(progressedA, 1), /different banner/);
});

test("rejects non-finite soft-pity increase and featured chance", () => {
  const invalidIncrease = config();
  invalidIncrease.banners[0].pity.softPityIncrease = Number.NaN;
  assert.throws(() => new GachaEngine(invalidIncrease, "test-banner"), /finite non-negative/);

  const invalidChance = config();
  invalidChance.banners[0].featuredChance = Number.POSITIVE_INFINITY;
  assert.throws(() => new GachaEngine(invalidChance, "test-banner"), /finite number between 0 and 1/);
});

test("rejects invalid pull counts", () => {
  const engine = new GachaEngine(config(), "test-banner", { random: () => 0 });
  assert.throws(() => engine.summon(engine.createState(), 0), /between 1 and 100/);
  assert.throws(() => engine.summon(engine.createState(), 101), /between 1 and 100/);
});
