import { test } from "node:test";
import assert from "node:assert/strict";
import axios from "axios";
import { createClient, buildUrl, generate } from "../dist/index.js";

test("buildUrl fills and encodes path params", () => {
  assert.equal(buildUrl("/pets/{id}/x/{n}", { id: 7, n: "a b" }), "/pets/7/x/a%20b");
  assert.throws(() => buildUrl("/pets/{id}", {}));
});

test("client sends method, url, query, headers and body", async () => {
  let seen;
  const instance = axios.create({
    baseURL: "https://example.com",
    adapter: async (config) => {
      seen = config;
      return { data: { ok: true }, status: 200, statusText: "OK", headers: {}, config };
    },
  });
  const api = createClient(instance);
  const data = await api.post("/pets/{id}", {
    params: { path: { id: 3 }, query: { q: "x" }, header: { "X-Trace": "1" } },
    body: { name: "Rex" },
  });
  assert.deepEqual(data, { ok: true });
  assert.equal(seen.method, "post");
  assert.equal(seen.url, "/pets/3");
  assert.deepEqual(seen.params, { q: "x" });
  assert.equal(seen.headers["X-Trace"], "1");
  assert.equal(seen.data, JSON.stringify({ name: "Rex" }));
});

test("generate handles 3.1 type arrays and refs", () => {
  const ts = generate({
    openapi: "3.1.0",
    paths: {},
    components: { schemas: { "my-thing": { type: ["string", "null"] } } },
  });
  assert.match(ts, /"my-thing": string \| null;/);
  assert.match(ts, /export type MyThing = components\["schemas"\]\["my-thing"\];/);
});
