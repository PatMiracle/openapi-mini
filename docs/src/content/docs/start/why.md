---
title: Why openapi-mini?
description: The problems openapi-mini solves when you build or consume an HTTP API, and how it changes the way you work.
---

Most frontend and API bugs that reach production are not clever logic errors. They are mismatches: the
client sends `petId` where the server expects `id`, a field that became optional is still read as if it
always exists, an endpoint is renamed and one call site is missed. openapi-mini exists to turn those
mismatches into compile errors.

## The problem: the contract lives in two places

When a client talks to an HTTP API, both sides agree on a contract: which URLs exist, which methods
they accept, what goes in the query string, what the body looks like, and what comes back. Without
tooling, that contract is written twice:

1. **On the server**, as route handlers and validation.
2. **On the client**, as hand-written TypeScript interfaces and string URLs.

```ts
// Hand-written client code. Nothing ties this to the real API.
interface Pet { id: number; name: string; tag: string }

const res = await axios.get<Pet>(`/pet/${id}`); // typo in the path: compiles fine
res.data.tag.toUpperCase();                      // tag is actually nullable: crashes at runtime
```

The compiler accepts all of this, because `axios.get<Pet>` is only a promise you make to TypeScript.
Nobody checks it against the server. As the API changes, the two copies drift apart and the only thing
that notices is a user.

## The fix: one contract, generated types

[OpenAPI](https://www.openapis.org/) is a standard, machine-readable way to describe an HTTP API. If
you already have a spec, or your backend framework produces one, it is the single source of truth for
the contract. openapi-mini reads that spec and generates TypeScript from it, so the client's types
come from the same document the server is built against.

```ts
import type { paths } from './api'; // generated from openapi.yaml

const api = createClient<paths>(axios.create({ baseURL: '/api' }));

const pet = await api.get('/pets/{id}', { params: { path: { id } } });
pet.tag.toUpperCase();
// ✗ 'pet.tag' is possibly 'null' or 'undefined'.

await api.get('/pet/{id}', { params: { path: { id } } });
// ✗ Type error: "/pet/{id}" is not a path in the spec.
```

When the spec changes, you regenerate the types and the compiler lists every call site that no longer
fits. You fix them before you ship, not after a bug report.

## How it helps you implement an API

openapi-mini is a client-side library, but it changes how the whole API gets built. It makes a
**spec-first** (or contract-first) workflow cheap enough to use on small projects too.

### 1. You design the API before you write it

Writing the OpenAPI document first forces the decisions that are expensive to change later: resource
names, which params are required, which fields can be null, what a create endpoint returns. Reviewers
can read a YAML file far more easily than a pull request that spreads those decisions across handlers.

### 2. Frontend and backend work in parallel

As soon as the spec is agreed, the frontend can generate types and build against them, using mocks or
a stub server, while the backend is still being written. Neither side waits for the other, and neither
has to guess.

### 3. The server can use the same types

The generated file is plain TypeScript with no runtime code. If your server is also written in
TypeScript, it can import the same `paths` and `components` types to check that its handlers return
what the spec promises:

```ts
import type { paths, Pet } from './api';

type ListPets = paths['/pets']['get'];

async function listPets(query: NonNullable<ListPets['params']>['query']): Promise<ListPets['response']> {
	return db.pets.findMany({ take: query?.limit }); // must return Pet[]
}
```

Now the spec constrains both ends. A handler that drops a required field fails to compile on the
server, and a client that sends the wrong body fails to compile on the client.

### 4. Changes become visible and reviewable

Because `api.d.ts` is generated and committed, every API change shows up as a diff in that file. A
pull request that renames a field shows the rename in the spec, the regenerated types, and every
call site the compiler made you update. Breaking changes are hard to hide.

### 5. Less code to write and maintain

You stop hand-writing request and response interfaces, URL builders, query-key factories and fetch
wrappers. The generator writes the types; the client and hooks are a thin, typed layer over Axios and
TanStack Query that you would otherwise build yourself.

### 6. AI coding agents can read it too

The generated `api.d.ts` is a compact map of your whole API, which makes it useful context for AI
coding agents and assistants as well as for people:

- **One file, one shape.** Every endpoint is listed under `paths` with the same
  `params` / `body` / `response` structure. An agent can read the file once and know every route, its
  method, its inputs and what it returns, without opening the backend's code or a long YAML spec.
- **Smaller than the spec.** Only the types are kept, not examples, servers, security schemes and
  other metadata, so it takes up less of the agent's context window than the spec does.
- **Intent stays attached.** `summary`, `description` and `deprecated` from the spec become JSDoc
  comments next to the types they describe, so an agent sees what a field means and which endpoints to
  avoid.
- **Mistakes are caught.** When an agent writes code against the client, the compiler checks it like
  any other code. A guessed path, a missing param or a misnamed field fails `tsc`, which the agent can
  run and fix before you review it.

Point your agent at `api.d.ts` (or list it in your `CLAUDE.md`, `AGENTS.md` or similar instructions
file) when you ask it to build features that call the API.

## Why this library and not a larger one?

There are mature tools in this space, notably openapi-typescript, openapi-fetch and
openapi-react-query. openapi-mini covers the same ground in a much smaller package, for projects that
want these trade-offs:

| Aspect | openapi-mini |
| --- | --- |
| HTTP layer | **Axios**, using your own instance, so existing interceptors, auth and retries keep working |
| Data fetching | Optional **TanStack Query** hooks via a separate `openapi-mini/query` entry point |
| Output | One `.d.ts` file with a simple `params` / `body` / `response` shape per operation |
| Runtime size | The client is a few dozen lines; the only dependency (`yaml`) is used by the CLI alone |
| Scope | OpenAPI 3.0 and 3.1, local `$ref`s, JSON bodies, the success response, and error responses on request (`--include-errors`). See [Limitations](../../reference/limitations/) |

If you need Swagger 2.0 or multi-file specs, a larger tool is the better fit.
If you use Axios and want something you can read end to end in an afternoon, this is it.

## Next steps

- [Getting started](../getting-started/): install, generate and make your first typed call.
- [Building an API with a spec](../../guides/spec-first-workflow/): a full spec-first workflow, from the
  first YAML file to CI.
