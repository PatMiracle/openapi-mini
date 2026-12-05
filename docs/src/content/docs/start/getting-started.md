---
title: Getting started
description: Install openapi-mini, generate types from your spec and make your first typed request.
---

This page takes you from an OpenAPI file to a typed API call in four steps.

## Requirements

- An **OpenAPI 3.0 or 3.1** document, in YAML or JSON. It can be a local file or a URL.
- **TypeScript** in your project.
- **Axios 1.x** (a required peer dependency).
- **@tanstack/react-query 5.x**, only if you want the query hooks.

## 1. Install

```bash
npm i openapi-mini axios
# optional, for the React hooks
npm i @tanstack/react-query
```

## 2. Generate types

Point the CLI at your spec and choose where the types should go:

```bash
npx openapi-mini ./openapi.yaml -o ./src/api.d.ts
```

A URL works too, which is handy when your backend serves its own spec:

```bash
npx openapi-mini https://api.example.com/openapi.json -o ./src/api.d.ts
```

Add it as a script so everyone regenerates the same way:

```json title="package.json"
{
	"scripts": {
		"api:gen": "openapi-mini ./openapi.yaml -o ./src/api.d.ts"
	}
}
```

:::tip
Commit `api.d.ts`. It makes API changes visible in code review, and the project builds without running
the generator first. Don't edit it by hand: the next run overwrites it.
:::

## 3. Create a client

Wrap an Axios instance with `createClient`, passing the generated `paths` type:

```ts title="src/api-client.ts"
import axios from 'axios';
import { createClient } from 'openapi-mini';
import type { paths } from './api';

export const api = createClient<paths>(axios.create({ baseURL: '/api' }));
```

Base URL, auth headers, interceptors and timeouts all stay on the Axios instance, configured the way
you already do it. The client is available as `api.axios` if you need it later.

## 4. Call the API

```ts
// GET /pets?limit=10
const pets = await api.get('/pets', { params: { query: { limit: 10 } } });

// GET /pets/1
const pet = await api.get('/pets/{id}', { params: { path: { id: 1 } } });

// POST /pets with a JSON body
const created = await api.post('/pets', { body: { name: 'Rex' } });
```

Each call returns the response body (`res.data`), typed from the spec. Your editor autocompletes paths
for each method, and the compiler rejects a wrong path, a missing path param, an unknown query param or
a body that doesn't match the schema.

## Using React?

Add the hooks on top of the same client:

```tsx
import { createQueryHooks } from 'openapi-mini/query';

export const $api = createQueryHooks(api);

function PetName({ id }: { id: number }) {
	const { data } = $api.useQuery('/pets/{id}', { params: { path: { id } } });
	return <span>{data?.name}</span>;
}
```

See [TanStack Query hooks](../../guides/tanstack-query/) for mutations, cache invalidation and prefetching.

## What next?

- [Building an API with a spec](../../guides/spec-first-workflow/) shows the workflow end to end.
- [The generated shape](../../reference/generated-shape/) explains what's in `api.d.ts`.
