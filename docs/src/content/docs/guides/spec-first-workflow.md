---
title: Building an API with a spec
description: A spec-first workflow with openapi-mini, from the first OpenAPI file to a server, a client and a CI check that keep each other honest.
---

This guide walks through building a small pet-store API **spec-first**: you write the contract, then
the server and client are both built against it. openapi-mini supplies the types that hold the two
together.

```
            openapi.yaml   ← the contract, reviewed like code
                 │
       npx openapi-mini
                 │
              api.d.ts     ← generated, committed
            ┌────┴────┐
       server code   client code
   (handlers typed   (createClient, hooks:
    by the spec)      calls typed by the spec)
```

## Step 1: Describe the API

Start with the resources and operations you need. Keep reusable shapes in `components/schemas`, since
those become named types like `Pet` in the generated file.

```yaml title="openapi.yaml"
openapi: 3.0.3
info: { title: Petstore, version: 1.0.0 }
paths:
  /pets:
    get:
      summary: List pets
      parameters:
        - { name: limit, in: query, schema: { type: integer } }
        - { name: status, in: query, schema: { $ref: '#/components/schemas/PetStatus' } }
      responses:
        '200':
          description: ok
          content:
            application/json:
              schema: { type: array, items: { $ref: '#/components/schemas/Pet' } }
    post:
      summary: Create a pet
      requestBody:
        required: true
        content:
          application/json:
            schema: { $ref: '#/components/schemas/NewPet' }
      responses:
        '201':
          description: created
          content:
            application/json:
              schema: { $ref: '#/components/schemas/Pet' }
  /pets/{id}:
    parameters:
      - { name: id, in: path, required: true, schema: { type: integer } }
    get:
      responses:
        '200':
          description: a pet
          content:
            application/json:
              schema: { $ref: '#/components/schemas/Pet' }
    delete:
      responses:
        '204': { description: deleted }
components:
  schemas:
    PetStatus:
      type: string
      enum: [available, pending, sold]
    NewPet:
      type: object
      required: [name]
      properties:
        name: { type: string, description: The pet's name }
        tag: { type: string, nullable: true }
        status: { $ref: '#/components/schemas/PetStatus' }
    Pet:
      allOf:
        - $ref: '#/components/schemas/NewPet'
        - type: object
          required: [id]
          properties:
            id: { type: integer }
```

Questions worth settling at this stage, because they are cheap to change now:

- **Which fields are required?** `required: [name]` makes `name` mandatory and every other property
  optional (`?`) in TypeScript.
- **Which can be null?** `nullable: true` (3.0) or `type: [string, 'null']` (3.1) adds `| null`. The
  compiler then makes every consumer handle it.
- **What does each operation return?** The first 2xx response becomes the return type. A response with
  no `content`, like the `204` above, becomes `void`.

## Step 2: Generate the types

```bash
npx openapi-mini openapi.yaml -o src/api.d.ts
```

The result describes every operation in the same shape:

```ts title="src/api.d.ts (excerpt)"
export interface paths {
	'/pets': {
		/** List pets */
		get: {
			params?: { query?: { limit?: number; status?: components['schemas']['PetStatus'] } };
			response: components['schemas']['Pet'][];
		};
		/** Create a pet */
		post: {
			body: components['schemas']['NewPet'];
			response: components['schemas']['Pet'];
		};
	};
	// ...
}

export type Pet = components['schemas']['Pet'];
```

If the API lives in a separate repository from the client, publish the spec (or the generated file)
somewhere both can reach. The CLI accepts a URL, so the client can generate straight from the server's
`/openapi.json`.

## Step 3: Implement the server against the types

The generated file has no runtime code, so a TypeScript server can import it directly. A small helper
pulls out the pieces of one operation:

```ts title="server/types.ts"
import type { paths } from '../src/api';

export type Op<P extends keyof paths, M extends keyof paths[P]> = paths[P][M];
export type Params<O> = O extends { params?: infer X } ? NonNullable<X> : never;
export type Body<O> = O extends { body?: infer B } ? B : never;
export type Response<O> = O extends { response: infer R } ? R : never;
```

Then each handler states which operation it implements, and the compiler checks the inputs it reads
and the value it returns:

```ts title="server/pets.ts"
import type { Op, Params, Body, Response } from './types';

type ListPets = Op<'/pets', 'get'>;
type CreatePet = Op<'/pets', 'post'>;

export async function listPets(query: Params<ListPets>['query']): Promise<Response<ListPets>> {
	return db.pets.findMany({ where: { status: query?.status }, take: query?.limit });
}

export async function createPet(body: Body<CreatePet>): Promise<Response<CreatePet>> {
	return db.pets.create({ data: body }); // must return a full Pet, including id
}
```

Wire these into Express, Fastify, Hono or whichever framework you use. The types don't validate
requests at runtime. Pair them with a validator (or a framework plugin that validates against the
OpenAPI document) for untrusted input.

:::note
The server side is optional. If your backend is not TypeScript, or generates the spec from its own
code, skip this step: the client still gets all of the checks below.
:::

## Step 4: Build the client against the same types

```ts title="src/api-client.ts"
import axios from 'axios';
import { createClient } from 'openapi-mini';
import { createQueryHooks } from 'openapi-mini/query';
import type { paths } from './api';

export const api = createClient<paths>(axios.create({ baseURL: '/api' }));
export const $api = createQueryHooks(api);
```

```tsx title="src/PetList.tsx"
import { useQueryClient } from '@tanstack/react-query';
import { $api } from './api-client';

export function PetList() {
	const qc = useQueryClient();
	const pets = $api.useQuery('/pets', { params: { query: { status: 'available' } } });
	const create = $api.useMutation('post', '/pets', {
		onSuccess: () => qc.invalidateQueries({ queryKey: $api.queryKey('/pets') }),
	});

	return (
		<>
			<ul>{pets.data?.map((p) => <li key={p.id}>{p.name}</li>)}</ul>
			<button onClick={() => create.mutate({ body: { name: 'Rex' } })}>Add Rex</button>
		</>
	);
}
```

Frontend work can start as soon as Step 2 is done. Until the server exists, point the Axios instance at
a mock server, or add an Axios adapter that returns fixture data.

## Step 5: Change the API safely

Say the team decides `tag` should be replaced with a list, `tags`. Change the spec:

```yaml del={3} ins={4}
    NewPet:
      properties:
        tag: { type: string, nullable: true }
        tags: { type: array, items: { type: string } }
```

Regenerate, then run the type checker:

```bash
npx openapi-mini openapi.yaml -o src/api.d.ts
npx tsc --noEmit
```

Every server handler and client component that still uses `tag` now fails to compile, with a pointer
to the exact line. The pull request contains the spec change, the regenerated `api.d.ts` and every
fix, so reviewers see the whole impact at once.

## Step 6: Keep the types in sync in CI

A committed `api.d.ts` can fall behind if someone edits the spec and forgets to regenerate. Catch that
in CI by regenerating and failing on any difference:

```yaml title=".github/workflows/api-types.yml"
name: API types
on: [push, pull_request]
jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22 }
      - run: npm ci
      - run: npx openapi-mini openapi.yaml -o src/api.d.ts
      - run: git diff --exit-code src/api.d.ts
      - run: npx tsc --noEmit
```

## Summary

| Without a shared spec | With openapi-mini |
| --- | --- |
| Client interfaces written by hand and drift from the server | Types generated from the same document the server implements |
| URL strings built with template literals | Paths autocompleted and checked per method |
| Missing or misnamed params found at runtime | Missing or misnamed params are compile errors |
| API changes discovered by users | API changes surface as type errors and a reviewable diff |
| Frontend waits for the backend | Both start from the agreed spec |
