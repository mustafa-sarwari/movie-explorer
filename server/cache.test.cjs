const { test } = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const { createCache } = require("./cache.cjs");
const { buildServer } = require("./index.cjs");

test("cache expires entries after the TTL and evicts oldest first", () => {
  const cache = createCache({ ttlMs: 1000, maxEntries: 2 });
  cache.set("a", 1, 0);
  cache.set("b", 2, 0);
  assert.equal(cache.get("a", 500), 1);
  assert.equal(cache.get("a", 1500), undefined);
  cache.set("c", 3, 2000);
  cache.set("d", 4, 2000);
  cache.set("e", 5, 2000);
  assert.equal(cache.size, 2);
  assert.equal(cache.get("c", 2000), undefined);
  assert.equal(cache.get("e", 2000), 5);
});

test("movie proxy caches repeat provider requests", async () => {
  let calls = 0;
  const server = buildServer({
    database: ":memory:",
    token: "test",
    fetchImpl: async () => {
      calls += 1;
      return new Response(
        JSON.stringify({ results: [{ id: calls, title: "Sample" }] }),
        { headers: { "Content-Type": "application/json" } },
      );
    },
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const url = "http://127.0.0.1:" + server.address().port;
  try {
    const first = await fetch(url + "/api/movies?page=1");
    assert.equal(first.headers.get("x-cache"), "MISS");
    assert.equal((await first.json()).results[0].id, 1);
    const second = await fetch(url + "/api/movies?page=1");
    assert.equal(second.headers.get("x-cache"), "HIT");
    assert.equal((await second.json()).results[0].id, 1);
    assert.equal(calls, 1);
    // A different page is a different cache entry.
    const third = await fetch(url + "/api/movies?page=2");
    assert.equal(third.headers.get("x-cache"), "MISS");
    assert.equal(calls, 2);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
