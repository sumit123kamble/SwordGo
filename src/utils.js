export function assetUrl(filename) {
  const baseUrl = typeof import.meta.env === 'object'
    ? import.meta.env.BASE_URL
    : 'public/';
  return `${baseUrl}assets/${encodeURIComponent(filename)}`;
}

export const clamp = (v, min, max) => Math.min(Math.max(v, min), max);

/** Move `value` toward `target` by at most `amount` without overshooting. */
export const approach = (value, target, amount) =>
  value < target ? Math.min(value + amount, target) : Math.max(value - amount, target);