import { PERK_HEALTH_BONUS, PERK_ATTACK_BONUS } from './constants.js';

/**
 * Level-up perks. To add a perk, append an entry here; the overlay lays out
 * its cards automatically. (Keyboard shortcuts exist for the first two: 1, 2.)
 */
export const PERKS = [
  {
    id: 'health',
    name: 'Vitality',
    color: '#ef4444',
    description: ['Raises your maximum', 'health and fully heals you.'],
    preview: (p) => `Max health ${p.maxHealth} -> ${p.maxHealth + PERK_HEALTH_BONUS}`,
    apply(p) {
      p.maxHealth += PERK_HEALTH_BONUS;
      p.health = p.maxHealth;
    },
  },
  {
    id: 'attack',
    name: 'Might',
    color: '#f59e0b',
    description: ['Your sword hits', 'harder.'],
    preview: (p) => `Sword damage ${p.attackDamage} -> ${p.attackDamage + PERK_ATTACK_BONUS}`,
    apply(p) {
      p.attackDamage += PERK_ATTACK_BONUS;
    },
  },
];