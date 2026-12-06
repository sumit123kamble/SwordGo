export const MAX_POTIONS = 5;
export const POTION_HEAL = 3;       // hearts restored per potion
const POTION_PRICE = 12;

// Armor: each tier reduces ALL incoming damage by this fraction.
const ARMOR = [
  { name: 'Leather Armor', price: 35,  reduction: 0.15 },
  { name: 'Chain Mail',    price: 80,  reduction: 0.30 },
  { name: 'Plate Armor',   price: 150, reduction: 0.45 },
];

// Swords: each tier adds this much sword damage.
const SWORDS = [
  { name: 'Iron Sword',    price: 45,  bonus: 1 },
  { name: 'Steel Sword',   price: 100, bonus: 2 },
  { name: 'Mythril Blade', price: 180, bonus: 3 },
];

export const ARMOR_REDUCTION = [0, ...ARMOR.map((a) => a.reduction)]; // indexed by armorTier
export const MAX_ARMOR_TIER = ARMOR.length;
export const MAX_SWORD_TIER = SWORDS.length;

/**
 * Shop stock. offer(player) describes what is currently for sale (it changes as
 * tiers are bought); buy(player) applies the purchase. Coins are deducted by Game.
 * To add an item, append an entry here. The shop screen lays out its cards itself.
 */
export const SHOP_ITEMS = [
  {
    id: 'potion',
    offer: (p) => ({
      name: 'Health Potion',
      color: '#ec4899',
      lines: [`Restores ${POTION_HEAL} hearts`, 'Drink with Q'],
      price: POTION_PRICE,
      status: `Owned ${p.potions} / ${MAX_POTIONS}`,
      soldOut: p.potions >= MAX_POTIONS,
    }),
    buy: (p) => { p.potions++; },
  },
  {
    id: 'armor',
    offer: (p) => {
      const next = ARMOR[p.armorTier];
      if (!next) {
        return { name: 'Armor', color: '#9ca3af', lines: ['Fully upgraded'], price: 0, status: 'MAX', soldOut: true };
      }
      return {
        name: next.name,
        color: '#9ca3af',
        lines: [`Take ${Math.round(next.reduction * 100)}% less damage`],
        price: next.price,
        status: `Tier ${p.armorTier} / ${ARMOR.length}`,
        soldOut: false,
      };
    },
    buy: (p) => { p.armorTier++; },
  },
  {
    id: 'sword',
    offer: (p) => {
      const next = SWORDS[p.swordTier];
      if (!next) {
        return { name: 'Sword', color: '#e5e7eb', lines: ['Fully upgraded'], price: 0, status: 'MAX', soldOut: true };
      }
      return {
        name: next.name,
        color: '#e5e7eb',
        lines: [`+${next.bonus} sword damage`],
        price: next.price,
        status: `Tier ${p.swordTier} / ${SWORDS.length}`,
        soldOut: false,
      };
    },
    buy: (p) => {
      p.attackDamage += SWORDS[p.swordTier].bonus;
      p.swordTier++;
    },
  },
];