---
title: The Axios client
description: Make typed requests with createClient, and keep using your own Axios instance for everything else.
---

`createClient` wraps an Axios instance and gives it methods whose paths, params, bodies and return
types all come from your generated `paths`.

```ts
import axios from 'axios';
import { createClient } from 'openapi-mini';
import type { paths } from './api';

export const api = createClient<paths>(axios.create({ baseURL: '/api' }));
```

## Making requests

There is one method per HTTP verb: `get`, `post`, `put`, `patch`, `delete`, `head` and `options`. Each
takes a path and an options object:

```ts
api.get(path, { params, body, config });
```

| Option | Where it goes |
| --- | --- |
| `params.path` | Substituted into the URL template (`/pets/{id}` → `/pets/7`) |
| `params.query` | Axios `params` (the query string) |
| `params.header` | Merged into the request headers |
| `body` | Axios `data` (sent as JSON by default) |
| `config` | Any other `AxiosRequestConfig`: `timeout`, `signal`, `responseType`… |

The method resolves to the **response body** (`res.data`), not the full Axios response.

```ts
const pets = await api.get('/pets', { params: { query: { limit: 10, status: 'available' } } });
//    ^? Pet[]

const pet = await api.get('/pets/{id}', { params: { path: { id: 1 } } });
//    ^? Pet

const created = await api.post('/pets', { body: { name: 'Rex' } });
//    ^? Pet

await api.delete('/pets/{id}', { params: { path: { id: 1 } } });
//    ^? void
```

## What the compiler catches

```ts
await api.get('/nope');
// ✗ unknown path

await api.post('/pets/{id}', { params: { path: { id: 1 } } });
// ✗ the spec has no POST on /pets/{id}

await api.get('/pets/{id}');
// ✗ path params are always required

await api.post('/pets', { body: { tag: 'x' } });
// ✗ body must match NewPet, which requires name

await api.get('/pets', { params: { query: { status: 'lost' } } });
// ✗ status is "available" | "pending" | "sold"
```

Path autocomplete is filtered by method: `api.post(` only suggests paths that have a `post` operation.

## When options are optional

If an operation has no required params and no required body, the options argument can be left out:

```ts
const all = await api.get('/pets'); // limit and status are both optional
```

As soon as anything is required (a path param, a required query param, a required body), the options
argument is required too.

## Per-request Axios config

Use `config` for anything that isn't part of the API contract:

```ts
await api.get('/pets', { config: { timeout: 2000 } });

const controller = new AbortController();
await api.get('/pets', { config: { signal: controller.signal } });
```

`params`, `body` and the method/URL are applied on top of `config`, so the typed values win if both are
set. Headers from `config.headers` and `params.header` are merged, with `params.header` taking
precedence.

## Auth, base URL and interceptors

The client has no settings of its own. Configure the Axios instance as usual, before or after creating
the client; it's available as `api.axios`.

```ts
const http = axios.create({ baseURL: import.meta.env.VITE_API_URL });

http.interceptors.request.use((req) => {
	req.headers.Authorization = `Bearer ${getToken()}`;
	return req;
});

export const api = createClient<paths>(http);
```

## Dynamic method: `request`

When the HTTP method is a variable, use `request`:

```ts
await api.request('delete', '/pets/{id}', { params: { path: { id: 1 } } });
```

It is typed the same way as the per-method functions.

## Errors

Non-2xx responses reject with Axios's own `AxiosError`, exactly as plain Axios does. By default openapi-mini
doesn't type error bodies. Most APIs use one error structure for every endpoint, so it is usually
enough to type that structure once and narrow errors with it
([why errors are off by default](../generating-types/#why-errors-are-left-out-by-default)):

```ts
import { isAxiosError } from 'axios';

try {
	await api.post('/pets', { body: { name: '' } });
} catch (err) {
	if (isAxiosError(err) && err.response?.status === 422) {
		console.log(err.response.data);
	}
}
```

If the types were generated with `--include-errors`, pass the operation's error type to `isAxiosError`:

```ts
import type { ErrorOf, Operation } from 'openapi-mini';

type CreatePet = Operation<paths, '/pets', 'post'>;

if (isAxiosError<ErrorOf<CreatePet>>(err) && err.response) {
	err.response.data; // ValidationError
}
```

A path param that is `undefined` or `null` at runtime throws `Missing path param "id" for /pets/{id}`
before any request is sent. Path params are URL-encoded.

## Typing your own helpers

The client's types are exported so you can write wrappers that stay typed:

```ts
import type { Operation, ResponseOf, PathsWithMethod } from 'openapi-mini';
import type { paths } from './api';

type GetPath = PathsWithMethod<paths, 'get'>;          // '/pets' | '/pets/{id}'
type PetResponse = ResponseOf<Operation<paths, '/pets/{id}', 'get'>>; // Pet
```

See the [API reference](../../reference/api/) for every exported type.
