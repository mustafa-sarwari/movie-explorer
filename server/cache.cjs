"use strict";

// Small in-memory TTL cache for provider responses. Bounded size with
// oldest-first eviction so a public demo cannot grow memory without limit.
function createCache({ ttlMs = 5 * 60 * 1000, maxEntries = 100 } = {}) {
  const entries = new Map();
  return {
    get(key, now = Date.now()) {
      const entry = entries.get(key);
      if (!entry) return undefined;
      if (entry.expiresAt <= now) {
        entries.delete(key);
        return undefined;
      }
      // Refresh recency so frequently used pages survive eviction.
      entries.delete(key);
      entries.set(key, entry);
      return entry.value;
    },
    set(key, value, now = Date.now()) {
      entries.delete(key);
      entries.set(key, { value, expiresAt: now + ttlMs });
      while (entries.size > maxEntries)
        entries.delete(entries.keys().next().value);
    },
    get size() {
      return entries.size;
    },
  };
}

module.exports = { createCache };
