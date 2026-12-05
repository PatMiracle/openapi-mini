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

test("generate emits errors only with includeErrors", () => {
  const doc = {
    openapi: "3.0.3",
    paths: {
      "/x": {
        get: {
          responses: {
            200: { description: "ok", content: { "application/json": { schema: { type: "string" } } } },
            404: { description: "missing" },
            "4XX": { description: "client", content: { "application/json": { schema: { type: "number" } } } },
            default: { description: "err", content: { "application/json": { schema: { type: "boolean" } } } },
          },
        },
        // "default" is the success response here, so it must not also be an error.
        delete: { responses: { default: { description: "x" } } },
      },
    },
  };
  assert.doesNotMatch(generate(doc), /errors/);
  const ts = generate(doc, { includeErrors: true });
  assert.match(ts, /response: string;\n\s+errors: \{\n\s+"404": void;\n\s+"4XX": number;\n\s+default: boolean;\n\s+\};/);
  assert.equal(ts.match(/errors:/g).length, 1);
});
