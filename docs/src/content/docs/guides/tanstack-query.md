---
title: TanStack Query hooks
description: Typed useQuery and useMutation hooks, query keys and query options built from your client.
---

`openapi-mini/query` wraps a client in [TanStack Query](https://tanstack.com/query) hooks. It is a
separate entry point, so projects that don't use React Query never import it.

```bash
npm i @tanstack/react-query
```

```ts
import { createQueryHooks } from 'openapi-mini/query';
import { api } from './api-client';

export const $api = createQueryHooks(api);
```

Your app still needs a `QueryClientProvider` at the root, as with any TanStack Query setup.

## `useQuery`

For GET operations. The arguments are the path, the request options, then TanStack's own options:

```tsx
function PetName({ id }: { id: number }) {
	const { data, isPending, error } = $api.useQuery(
		'/pets/{id}',
		{ params: { path: { id } } },
		{ staleTime: 5_000 },
	);
	if (isPending) return <Spinner />;
	if (error) return <p>{error.message}</p>; // error is AxiosError
	return <span>{data.name}</span>;
}
```

`data` is typed as the operation's response, and `error` as `AxiosError`. If the types were generated
with `--include-errors`, `error.response.data` is the union of the operation's error bodies. Only GET paths are accepted.

When the request options are optional, pass `undefined` to reach the third argument. `select` changes
the type of `data`:

```ts
const names = $api.useQuery('/pets', undefined, {
	select: (pets) => pets.map((p) => p.name),
});
names.data; // string[] | undefined
```

`queryKey` and `queryFn` are filled in for you; every other `useQuery` option (`enabled`,
`refetchInterval`, `placeholderData`…) is accepted.

### Cancellation

The hook passes TanStack's `AbortSignal` to Axios. When a component unmounts or a query is cancelled,
the HTTP request is aborted too.

## `useMutation`

For any method. Pass the method and path; the variables for `mutate` are the request options:

```tsx
import { useQueryClient } from '@tanstack/react-query';

function AddPet() {
	const qc = useQueryClient();
	const create = $api.useMutation('post', '/pets', {
		onSuccess: (pet) => {
			// pet is typed as Pet
			qc.invalidateQueries({ queryKey: $api.queryKey('/pets') });
		},
	});

	return <button onClick={() => create.mutate({ body: { name: 'Rex' } })}>Add</button>;
}
```

```ts
const remove = $api.useMutation('delete', '/pets/{id}');
remove.mutate({ params: { path: { id: 7 } } });
```

If the operation needs no params or body, `mutate()` can be called with no arguments. Otherwise the
variables are required and checked like any other request.

## Query keys

Every query uses the key `[prefix, path, params]`, where `prefix` defaults to `"api"`:

```ts
$api.queryKey('/pets/{id}', { params: { path: { id: 1 } } });
// ['api', '/pets/{id}', { path: { id: 1 } }]

$api.queryKey('/pets/{id}');
// ['api', '/pets/{id}', {}]
```

Use them with the `QueryClient`:

```ts
// Refetch one pet
qc.invalidateQueries({ queryKey: $api.queryKey('/pets/{id}', { params: { path: { id: 1 } } }) });

// Refetch every cached /pets list, whatever its query params
qc.invalidateQueries({ queryKey: ['api', '/pets'] });
```

TanStack matches keys by prefix, so `['api', '/pets']` matches all variants of that path.
`$api.queryKey('/pets')` adds `{}` as a third element; TanStack's partial matching treats an empty
object as matching any params object, so it also matches every `/pets` query.

### Changing the prefix

Pass a second argument to use a different prefix, for example when you have two APIs in one app:

```ts
export const $billing = createQueryHooks(billingApi, 'billing');
```

## `queryOptions`

Returns a ready-made `{ queryKey, queryFn }` for the APIs that take query options instead of a hook
call:

```ts
// Prefetch on the server or in a route loader
await queryClient.prefetchQuery($api.queryOptions('/pets'));

// Suspense
const { data } = useSuspenseQuery($api.queryOptions('/pets/{id}', { params: { path: { id } } }));

// Imperative
const pet = await queryClient.fetchQuery($api.queryOptions('/pets/{id}', { params: { path: { id: 1 } } }));

// Many queries at once
useQueries({ queries: ids.map((id) => $api.queryOptions('/pets/{id}', { params: { path: { id } } })) });
```

Spread it to add more options: `{ ...$api.queryOptions('/pets'), staleTime: 60_000 }`.
