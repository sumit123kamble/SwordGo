export const clamp = (v, min, max) => Math.min(Math.max(v, min), max);

/** Move `value` toward `target` by at most `amount` without overshooting. */
export const approach = (value, target, amount) =>
  value < target ? Math.min(value + amount, target) : Math.max(value - amount, target);