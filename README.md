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
npx openapi-mini ./openapi.yaml -o ./src/api.d.ts --include-errors   # also type error responses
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

## Typed errors (`--include-errors`)

With `--include-errors`, every non-2xx response (`404`, `4XX`, `default`…) is added to the operation as
`errors: { [status]: Body }`. The hooks then type `error.response.data` as the union of those bodies:

```ts
const { error } = $api.useQuery("/pets/{id}", { params: { path: { id } } });
error?.response?.data.message; // components["schemas"]["Error"]

// With the plain client, narrow it yourself:
import { isAxiosError } from "axios";
import type { ErrorOf, ErrorsOf, Operation } from "openapi-mini";
type GetPet = Operation<paths, "/pets/{id}", "get">;
type NotFound = ErrorsOf<GetPet>[404];
if (isAxiosError<ErrorOf<GetPet>>(err)) err.response?.data;
```

Without the flag, errors stay `AxiosError<unknown>`.

## What the generator supports

OpenAPI 3.0 and 3.1: `$ref` (local), objects, arrays, enums, `const`, `allOf` / `oneOf` / `anyOf`,
`nullable` and type arrays, `additionalProperties`, path/query/header params (path-level and operation-level),
JSON request bodies, the first 2xx response (`void` when it has no body), and error responses with
`--include-errors`. Descriptions become JSDoc.

It does not support Swagger 2.0 or external file `$ref`s.

## Develop

```bash
npm install
npm test   # build, generate example/api.d.ts and example/api-errors.d.ts from example/petstore.yaml, type-check example/*.tsx, run tests
```
