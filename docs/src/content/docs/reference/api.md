---
title: API
description: Every function and type exported by openapi-mini and openapi-mini/query.
---

openapi-mini has two entry points:

| Import | Contents | Needs |
| --- | --- | --- |
| `openapi-mini` | `generate`, `createClient`, `buildUrl` and the client types | `axios` |
| `openapi-mini/query` | `createQueryHooks` and the hook types | `axios`, `@tanstack/react-query` |

Nothing imported from `openapi-mini` touches React Query, so it is safe to use without it.

## `openapi-mini`

### `generate(doc)`

```ts
function generate(doc: any): string;
```

Converts a parsed OpenAPI 3.0/3.1 document to TypeScript source. It doesn't read files, fetch URLs or
validate the document. See [Generating types](../../guides/generating-types/#from-code).

### `createClient<P>(axios)`

```ts
function createClient<P>(axios: AxiosInstance): Client<P>;
```

Returns a typed client over the given Axios instance. `P` is the generated `paths` interface.

### `Client<P>`

```ts
interface Client<P> {
	axios: AxiosInstance;
	request(method, path, options?): Promise<Response>;
	get(path, options?): Promise<Response>;
	post(path, options?): Promise<Response>;
	put(path, options?): Promise<Response>;
	patch(path, options?): Promise<Response>;
	delete(path, options?): Promise<Response>;
	head(path, options?): Promise<Response>;
	options(path, options?): Promise<Response>;
}
```

(Signatures simplified.) Each method accepts only the paths that support it, and `options` is required
when the operation has any required params or body. See [The Axios client](../../guides/axios-client/).

### `buildUrl(path, pathParams?)`

```ts
function buildUrl(path: string, pathParams?: Record<string, unknown>): string;
```

Fills `{name}` placeholders in a path template. Values are converted with `String()` and
URL-encoded.

```ts
buildUrl('/pets/{id}', { id: 7 });         // '/pets/7'
buildUrl('/files/{name}', { name: 'a b' }); // '/files/a%20b'
buildUrl('/pets/{id}');                     // throws: Missing path param "id" for /pets/{id}
```

### Types

| Type | Description |
| --- | --- |
| `HttpMethod` | `"get" \| "put" \| "post" \| "delete" \| "patch" \| "head" \| "options"` |
| `PathsWithMethod<P, M>` | Union of the paths in `P` that support method `M` |
| `Operation<P, Path, M>` | The generated operation object, `P[Path][M]` |
| `RequestOptions<O>` | What the caller passes: the operation without `response`, plus `config?: AxiosRequestConfig` |
| `ResponseOf<O>` | The operation's `response` type |
| `ErrorOf<O>` | Union of the operation's error bodies (`--include-errors`), otherwise `unknown` |
| `ErrorsOf<O>` | The operation's `errors` keyed by status code, otherwise `{}` |
| `RequestInput<O>` | The operation minus `response` and `errors`: its `params` and `body` |
| `RequestArgs<O, Extra>` | The argument tuple: `[options?]` when nothing is required, `[options]` otherwise, followed by `Extra` |

```ts
import type { Operation, PathsWithMethod, RequestOptions, ResponseOf } from 'openapi-mini';
import type { paths } from './api';

type DeletablePaths = PathsWithMethod<paths, 'delete'>;   // '/pets/{id}'
type CreatePet = Operation<paths, '/pets', 'post'>;
type CreatePetOptions = RequestOptions<CreatePet>;        // { body: NewPet; config?: AxiosRequestConfig }
type CreatedPet = ResponseOf<CreatePet>;                  // Pet
```

## `openapi-mini/query`

### `createQueryHooks(client, keyPrefix?)`

```ts
function createQueryHooks<P>(client: Client<P>, keyPrefix?: string): QueryHooks<P>;
```

`keyPrefix` defaults to `"api"` and is the first element of every query key.

### `QueryHooks<P>`

| Member | Signature (simplified) | Description |
| --- | --- | --- |
| `useQuery` | `(path, options?, queryOptions?) => UseQueryResult<TData, AxiosError<ErrorOf<Op>>>` | `useQuery` for a GET path |
| `useMutation` | `(method, path, mutationOptions?) => UseMutationResult<Response, AxiosError<ErrorOf<Op>>, Vars>` | `useMutation` for any method |
| `queryKey` | `(path, options?) => ['prefix', path, params]` | The key used for a GET request |
| `queryOptions` | `(path, options?) => { queryKey, queryFn }` | For `useSuspenseQuery`, `prefetchQuery`, `fetchQuery`, `useQueries` |

See [TanStack Query hooks](../../guides/tanstack-query/) for examples.

### Types

| Type | Description |
| --- | --- |
| `ApiQueryKey<K>` | `readonly [prefix: string, path: K, params: unknown]` |
| `ApiQueryOptions<TRes, TData>` | TanStack `UseQueryOptions` without `queryKey` and `queryFn` |
| `ApiMutationOptions<O>` | TanStack `UseMutationOptions` without `mutationFn` |
| `MutationVars<O>` | The variables for `mutate()`; may be omitted when the operation needs nothing |
