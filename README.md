# openapi-mini

A tiny version of openapi-typescript + openapi-fetch + openapi-react-query, built on Axios.

## Install

```bash
npm i openapi-mini
```

## 1. Generate types (YAML or JSON)

```bash
npx openapi-mini ./openapi.yaml -o ./src/api.d.ts
npx openapi-mini https://api.example.com/openapi.json -o ./src/api.d.ts
```

## 2. Axios

```ts
import axios from "axios";
import { createClient } from "openapi-mini";
import type { paths } from "./api";

export const api = createClient<paths>(axios.create({ baseURL: "/api" }));

const pets = await api.get("/pets", { params: { query: { limit: 10 } } });
const pet  = await api.get("/pets/{id}", { params: { path: { id: 1 } } });
await api.post("/pets", { body: { name: "Rex" } });
await api.get("/pets", { config: { timeout: 2000 } }); // any extra AxiosRequestConfig
```

Paths, params, bodies and responses all come from the spec. A wrong path, method, param or body is a type error.
Interceptors, auth and base URL stay on your own axios instance (`api.axios`).

## 3. TanStack Query

```tsx
import { createQueryHooks } from "openapi-mini/query";

export const $api = createQueryHooks(api);

const { data } = $api.useQuery("/pets/{id}", { params: { path: { id } } }, { staleTime: 5_000 });
const create   = $api.useMutation("post", "/pets", { onSuccess: () => qc.invalidateQueries({ queryKey: $api.queryKey("/pets") }) });
create.mutate({ body: { name: "Rex" } });

// For useSuspenseQuery / prefetchQuery / fetchQuery:
queryClient.prefetchQuery($api.queryOptions("/pets"));
```

## What the generator supports

OpenAPI 3.0 and 3.1: `$ref` (local), objects, arrays, enums, `const`, `allOf` / `oneOf` / `anyOf`,
`nullable` and type arrays, `additionalProperties`, path/query/header params (path-level and operation-level),
JSON request bodies, the first 2xx response (`void` when it has no body). Descriptions become JSDoc.

It does not support Swagger 2.0, external file `$ref`s, or typed error responses.

## Develop

```bash
npm install
npm test   # build, generate example/api.d.ts from example/petstore.yaml, type-check example/usage.tsx, run tests
```
