import { secureRandom, weightedPick } from "./random.js";
import { rollRarity, rollPool, validateRates } from "./probability.js";

export class GachaEngine {
  constructor(config, bannerId, options = {}) {
    this.config = structuredClone(config);
    this.random = options.random ?? secureRandom;
    this.banner = this.config.banners
      ? this.config.banners.find(item => item.id === bannerId) ?? this.config.banners[0]
      : this.config.banner;
    if (!this.banner) throw new Error("Banner configuration not found.");
    this.validate();
  }

  validate() {
    validateRates(this.config.rates);
    for (const rarity of this.config.rates) {
      if (!this.config.pool?.[rarity.id]?.length) throw new Error("Missing reward pool: " + rarity.id);
    }
    const pity = this.banner.pity ?? { enabled: false };
    if (pity.enabled) {
      if (!Number.isInteger(pity.hardPity) || pity.hardPity < 1) throw new Error("Hard pity must be a positive integer.");
      if (!this.config.rates.some(r => r.id === pity.guaranteedRarity)) throw new Error("Pity rarity is not configured.");
      if (pity.softPity != null && (!Number.isInteger(pity.softPity) || pity.softPity < 1 || pity.softPity > pity.hardPity)) throw new Error("Soft pity must be between 1 and hard pity.");
      const softPityIncrease = pity.softPityIncrease ?? 0;
      if (!Number.isFinite(softPityIncrease) || softPityIncrease < 0) {
        throw new Error("Soft pity increase must be a finite non-negative number.");
      }
    }
    const featured = this.banner.featured ?? [];
    for (const item of featured) {
      if (!item.id || !Number.isFinite(item.weight ?? 1) || (item.weight ?? 1) < 0) throw new Error("Invalid featured reward entry.");
    }
    if (featured.length && featured.reduce((sum, x) => sum + (x.weight ?? 1), 0) <= 0) throw new Error("Featured reward weights must total above zero.");
    const featuredChance = this.banner.featuredChance ?? 0;
    if (!Number.isFinite(featuredChance) || featuredChance < 0 || featuredChance > 1) {
      throw new Error("Featured chance must be a finite number between 0 and 1.");
    }
  }

  createState() {
    return { bannerId: this.banner.id, pityCount: 0, guaranteedFeatured: false, totalPulls: 0 };
  }

  summon(state = this.createState(), count = 1) {
    if (state.bannerId !== this.banner.id) throw new Error("Pity state belongs to a different banner.");
    if (!Number.isInteger(count) || count < 1 || count > 100) throw new Error("Pull count must be between 1 and 100.");
    const nextState = { ...state };
    const results = [];
    for (let i = 0; i < count; i++) results.push(this.pull(nextState));
    return { state: nextState, results };
  }

  pull(state) {
    const pity = this.banner.pity ?? { enabled: false };
    const forced = pity.enabled && state.pityCount + 1 >= pity.hardPity;
    const rarity = forced
      ? this.config.rates.find(r => r.id === pity.guaranteedRarity)
      : rollRarity(this.adjustRates(state.pityCount, pity), this.random);
    if (!rarity) throw new Error("Configured pity rarity is missing.");

    let item;
    let featured = false;
    const featuredPool = this.banner.featured ?? [];
    if (rarity.id === this.banner.featuredRarity && featuredPool.length) {
      if (state.guaranteedFeatured || this.random() < (this.banner.featuredChance ?? 0.5)) {
        item = weightedPick(featuredPool.map(x => ({ ...x, weight: x.weight ?? 1 })), this.random);
        featured = true;
        state.guaranteedFeatured = false;
      } else {
        item = rollPool(this.config.pool[rarity.id], this.random);
        state.guaranteedFeatured = true;
      }
    } else {
      item = rollPool(this.config.pool[rarity.id], this.random);
    }

    state.totalPulls += 1;
    state.pityCount = rarity.id === pity.guaranteedRarity ? 0 : state.pityCount + 1;
    return { ...item, rarityId: rarity.id, rarityName: rarity.name, featured, bannerId: this.banner.id, pullNumber: state.totalPulls, hardPity: forced };
  }

  adjustRates(pityCount, pity) {
    const rates = this.config.rates.map(r => ({ ...r }));
    if (!pity.enabled || !pity.softPity || pityCount + 1 < pity.softPity) return rates;
    const target = rates.find(r => r.id === pity.guaranteedRarity);
    const others = rates.filter(r => r.id !== pity.guaranteedRarity);
    if (!target) throw new Error("Soft pity target is missing.");
    const otherTotal = others.reduce((sum, r) => sum + r.rate, 0);
    target.rate = Math.min(100, target.rate + (pityCount + 1 - pity.softPity) * (pity.softPityIncrease ?? 0));
    for (const other of others) other.rate = otherTotal ? other.rate / otherTotal * (100 - target.rate) : 0;
    return rates;
  }
}
