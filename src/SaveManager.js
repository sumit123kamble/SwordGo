const KEY = 'swordgo.save.v1';

/** Thin localStorage wrapper. Every call is safe if storage is blocked or the data is corrupt. */
export const SaveManager = {
  load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      return data && data.version === 1 ? data : null;
    } catch {
      return null;
    }
  },

  save(data) {
    try {
      localStorage.setItem(KEY, JSON.stringify({ version: 1, savedAt: Date.now(), ...data }));
      return true;
    } catch {
      return false;
    }
  },

  clear() {
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
  },
};