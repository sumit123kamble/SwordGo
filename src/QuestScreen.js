import { VIEW_W, VIEW_H } from './constants.js';
import { QUESTS, rewardText } from './quests.js';

/** Compact quest log: one line per quest, room for 11. `log` is a QuestLog. */
export function renderQuests(ctx, menu, log) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.82)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 40px monospace';
  ctx.fillText('QUESTS', VIEW_W / 2, 54);

  const done = QUESTS.filter((q) => log.progress[q.id]?.done).length;
  ctx.fillStyle = '#9ca3af';
  ctx.font = '14px monospace';
  ctx.fillText(`${done} / ${QUESTS.length} completed`, VIEW_W / 2, 76);

  const x = 40;
  const w = VIEW_W - 80;
  const rowH = 30;
  const step = 34;
  const top = 90;

  QUESTS.forEach((q, i) => {
    const p = log.progress[q.id] ?? { count: 0, done: false };
    const y = top + i * step;

    ctx.fillStyle = p.done ? 'rgba(22, 101, 52, 0.55)' : 'rgba(31, 41, 55, 0.9)';
    ctx.fillRect(x, y, w, rowH);
    ctx.strokeStyle = p.done ? '#22c55e' : '#4b5563';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, rowH);

    ctx.textAlign = 'left';
    ctx.fillStyle = p.done ? '#86efac' : '#ffffff';
    ctx.font = 'bold 13px monospace';
    ctx.fillText(q.title, x + 10, y + 19);

    ctx.fillStyle = '#9ca3af';
    ctx.font = '12px monospace';
    ctx.fillText(q.desc, x + 200, y + 19);

    // Progress bar + count
    const bx = x + 530;
    const bw = 120;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(bx, y + 10, bw, 10);
    ctx.fillStyle = p.done ? '#22c55e' : '#60a5fa';
    ctx.fillRect(bx, y + 10, bw * Math.min(1, p.count / q.target), 10);
    ctx.fillStyle = '#e5e7eb';
    ctx.fillText(p.done ? 'DONE' : `${p.count}/${q.target}`, bx + bw + 8, y + 19);

    ctx.fillStyle = '#facc15';
    ctx.textAlign = 'right';
    ctx.fillText(rewardText(q.reward), x + w - 10, y + 19);
  });

  ctx.textAlign = 'left';
  menu.render(ctx);
}
