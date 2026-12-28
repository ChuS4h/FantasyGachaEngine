export const demoConfig = {
  rates: [
    { id: "common", name: "Common", rate: 50 },
    { id: "rare", name: "Rare", rate: 30 },
    { id: "epic", name: "Epic", rate: 15 },
    { id: "legendary", name: "Legendary", rate: 4 },
    { id: "mythic", name: "Mythic", rate: 1 }
  ],
  pool: {
    common: [{ id: "mossling", name: "Mossling", emoji: "🌱", element: "Nature" }, { id: "ember", name: "Ember Mote", emoji: "🔥", element: "Fire" }],
    rare: [{ id: "rook", name: "Rook", emoji: "🛡️", element: "Earth" }, { id: "sylph", name: "Sylph", emoji: "🪽", element: "Wind" }],
    epic: [{ id: "kael", name: "Kael, Rune Knight", emoji: "⚔️", element: "Arcane" }, { id: "nyx", name: "Nyx, Moon Weaver", emoji: "🌙", element: "Shadow" }],
    legendary: [{ id: "solaris", name: "Solaris, Dawnkeeper", emoji: "☀️", element: "Light" }, { id: "vael", name: "Vael, Void Warden", emoji: "🌌", element: "Void" }],
    mythic: [{ id: "aurelia", name: "Aurelia, Worldsong", emoji: "🐉", element: "Celestial" }]
  },
  banners: [
    {
      id: "starfall-convocation", name: "The Starfall Convocation", subtitle: "Seek the legendary guardians of the Astral Realm.",
      featuredRarity: "legendary", featuredChance: 0.5,
      featured: [{ id: "lyra", name: "Lyra, Starbound Oracle", emoji: "✨", element: "Celestial", weight: 1 }],
      pity: { enabled: true, softPity: 70, hardPity: 90, guaranteedRarity: "legendary", softPityIncrease: 5 }
    },
    {
      id: "eclipse-oath", name: "The Eclipse Oath", subtitle: "Call upon the keepers of the shadowed frontier.",
      featuredRarity: "legendary", featuredChance: 0.5,
      featured: [{ id: "morrigan", name: "Morrigan, Eclipse Queen", emoji: "🌑", element: "Shadow", weight: 1 }],
      pity: { enabled: true, softPity: 65, hardPity: 80, guaranteedRarity: "legendary", softPityIncrease: 6 }
    }
  ]
};