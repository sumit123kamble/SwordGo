import { VIEW_W, VIEW_H } from './constants.js';
import { QUESTS, rewardText } from './quests.js';

const GAME_TITLE = 'SWORDGO';

function dim(ctx, alpha) {
  ctx.fillStyle = `rgba(0, 0, 0, ${alpha})`;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function centered(ctx, str, y, { size = 18, color = '#ffffff', bold = false } = {}) {
  ctx.textAlign = 'center';
  ctx.fillStyle = color;
  ctx.font = `${bold ? 'bold ' : ''}${size}px monospace`;
  ctx.fillText(str, VIEW_W / 2, y);
  ctx.textAlign = 'left';
}

export function renderTitle(ctx, menu, background) {
  if (background?.complete && background.naturalWidth > 0) {
    ctx.drawImage(background, 0, 0, VIEW_W, VIEW_H);
    dim(ctx, 0.3);
  } else {
    dim(ctx, 0.55);
  }
  centered(ctx, GAME_TITLE, 130, { size: 72, color: '#facc15', bold: true });
  centered(ctx, 'A 2D action-adventure', 166, { color: '#e5e7eb' });

  menu.render(ctx);
}

export function renderPause(ctx, menu) {
  dim(ctx, 0.6);
  centered(ctx, 'PAUSED', 130, { size: 56, bold: true });
  menu.render(ctx);
}

export function renderGameOver(ctx, menu, player) {
  dim(ctx, 0.7);
  centered(ctx, 'YOU DIED', 150, { size: 64, color: '#ef4444', bold: true });
  centered(ctx, `Level ${player.level}    Coins ${player.coins}`, 196, { color: '#e5e7eb' });
  menu.render(ctx);
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

/** info: { name, isLast, time, kills, totalEnemies, coins } */
export function renderComplete(ctx, menu, info) {
  dim(ctx, 0.65);
  centered(ctx, info.isLast ? 'YOU WIN!' : 'STAGE COMPLETE', 130, {
    size: 56, color: '#facc15', bold: true,
  });
  centered(ctx, info.name, 170, { size: 20, color: '#e5e7eb' });

  centered(ctx, `Time   ${formatTime(info.time)}`, 214, { size: 18 });
  centered(ctx, `Enemies defeated   ${info.kills} / ${info.totalEnemies}`, 242, { size: 18 });
  centered(ctx, `Coins   ${info.coins}`, 270, { size: 18 });

  menu.render(ctx);
}

/** Quest log. `log` is a QuestLog. */
export function renderQuests(ctx, menu, log) {
  dim(ctx, 0.8);
  centered(ctx, 'QUESTS', 62, { size: 44, color: '#facc15', bold: true });

  const done = QUESTS.filter((q) => log.progress[q.id]?.done).length;
  centered(ctx, `${done} / ${QUESTS.length} completed`, 88, { size: 15, color: '#9ca3af' });

  QUESTS.forEach((q, i) => {
    const p = log.progress[q.id] ?? { count: 0, done: false };
    const x = 110;
    const w = 740;
    const h = 42;
    const y = 104 + i * 46;

    ctx.fillStyle = p.done ? 'rgba(22, 101, 52, 0.55)' : 'rgba(31, 41, 55, 0.9)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = p.done ? '#22c55e' : '#4b5563';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);

    ctx.textAlign = 'left';
    ctx.fillStyle = p.done ? '#86efac' : '#ffffff';
    ctx.font = 'bold 15px monospace';
    ctx.fillText(q.title, x + 12, y + 18);
    ctx.fillStyle = '#9ca3af';
    ctx.font = '13px monospace';
    ctx.fillText(q.desc, x + 12, y + 35);

    // Progress bar + count
    const bx = x + 440;
    const bw = 190;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(bx, y + 8, bw, 10);
    ctx.fillStyle = p.done ? '#22c55e' : '#60a5fa';
    ctx.fillRect(bx, y + 8, bw * Math.min(1, p.count / q.target), 10);
    ctx.fillStyle = '#e5e7eb';
    ctx.font = '12px monospace';
    ctx.fillText(p.done ? 'DONE' : `${p.count}/${q.target}`, bx + bw + 10, y + 18);

    ctx.fillStyle = '#facc15';
    ctx.fillText(`Reward: ${rewardText(q.reward)}`, bx, y + 35);
  });

  menu.render(ctx);
}

/** Yes / Cancel confirmation. `lines` are shown under the heading. */
export function renderConfirm(ctx, menu, heading, lines) {
  dim(ctx, 0.8);
  centered(ctx, heading, 150, { size: 38, color: '#f87171', bold: true });
  lines.forEach((line, i) => centered(ctx, line, 200 + i * 26, { size: 17, color: '#e5e7eb' }));
  menu.render(ctx);
}