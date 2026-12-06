/**
 * Quest definitions. A quest completes when the game reports its `event`
 * `target` times (see Game#trackQuest). Rewards are paid out automatically.
 *
 * Events used by the game:
 *   kill, kill:<enemyType>   enemy defeated (walker, jumper, shooter, slime, skeleton, boss, mage)
 *   coin                     coins picked up (amount = number of coins)
 *   buy, buy:<shopItemId>    shop purchase (potion, armor, sword)
 *   stage:<index>            stage completed (0 = first stage)
 *
 * The quest screen has room for 11 rows; add more only after changing its layout.
 */
export const QUESTS = [
  { id: 'hunter',  title: 'Monster Hunter',   desc: 'Defeat 10 enemies',             event: 'kill',           target: 10, reward: { coins: 20 } },
  { id: 'sharp',   title: 'Sharpshooter',     desc: 'Defeat 3 shooters',             event: 'kill:shooter',   target: 3,  reward: { xp: 25 } },
  { id: 'rich',    title: 'Treasure Seeker',  desc: 'Collect 60 coins',              event: 'coin',           target: 60, reward: { xp: 30 } },
  { id: 'shopper', title: 'Well Equipped',    desc: 'Buy 3 items from the shop',     event: 'buy',            target: 3,  reward: { xp: 30 } },
  { id: 'hills',   title: 'Out of the Hills', desc: 'Complete Stage 1',              event: 'stage:0',        target: 1,  reward: { coins: 25 } },
  { id: 'keep',    title: 'Keep Clearer',     desc: 'Complete Stage 2',              event: 'stage:1',        target: 1,  reward: { coins: 40 } },
  { id: 'warden',  title: 'Warden Slayer',    desc: 'Defeat the Obsidian Warden',    event: 'kill:boss',      target: 1,  reward: { coins: 100, xp: 100 } },
  { id: 'slimes',  title: 'Slime Squisher',   desc: 'Defeat 15 blood slimes',        event: 'kill:slime',     target: 15, reward: { coins: 40 } },
  { id: 'bones',   title: 'Bone Collector',   desc: 'Defeat 5 skeletons',            event: 'kill:skeleton',  target: 5,  reward: { xp: 40 } },
  { id: 'half',    title: 'Halfway There',    desc: 'Complete Stage 5',              event: 'stage:4',        target: 1,  reward: { coins: 60 } },
  { id: 'mage',    title: 'Archmage Slayer',  desc: 'Defeat the Archmage',           event: 'kill:mage',      target: 1,  reward: { coins: 200, xp: 200 } },
];

export function rewardText(reward = {}) {
  return [reward.coins && `${reward.coins} coins`, reward.xp && `${reward.xp} XP`]
    .filter(Boolean)
    .join(' + ');
}

/** Progress tracking; serialisable for the save file. */
export class QuestLog {
  constructor() {
    this.progress = {};
    this.reset();
  }

  reset() {
    this.progress = Object.fromEntries(QUESTS.map((q) => [q.id, { count: 0, done: false }]));
  }

  /** Report an event. Returns the quests that completed because of it. */
  track(event, amount = 1) {
    const completed = [];
    for (const q of QUESTS) {
      const p = this.progress[q.id];
      if (p.done || q.event !== event) continue;

      p.count = Math.min(q.target, p.count + amount);
      if (p.count >= q.target) {
        p.done = true;
        completed.push(q);
      }
    }
    return completed;
  }

  toJSON() {
    return this.progress;
  }

  /** Old saves simply lack the newer quests; those start at zero. */
  load(data) {
    this.reset();
    for (const id of Object.keys(this.progress)) {
      const saved = data?.[id];
      if (!saved) continue;
      this.progress[id] = { count: Number(saved.count) || 0, done: Boolean(saved.done) };
    }
  }
}
