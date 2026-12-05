---
title: The generated shape
description: The exact structure of the paths interface that the generator writes and the client and hooks read.
---

The generator, the client and the query hooks all agree on one shape. Every operation in `paths` looks
like this:

```ts
paths[path][method] = {
	params?: {
		path?: { ... };
		query?: { ... };
		header?: { ... };
	};
	body?: T;
	response: T;
	errors?: { [status: string]: T }; // only with --include-errors
};
```

## Keys

| Key | Present when | Optional when |
| --- | --- | --- |
| `params` | The operation (or its path item) has at least one `path`, `query` or `header` parameter | Nothing inside it is required |
| `params.path` | There are path parameters | Never: path params are always required |
| `params.query` | There are query parameters | None of them has `required: true` |
| `params.header` | There are header parameters | None of them has `required: true` |
| `body` | The operation has a `requestBody` | `requestBody.required` is not `true` |
| `response` | Always | Never |
| `errors` | `--include-errors` is set and the operation has a non-success response | Never (the key is simply left out) |

Cookie parameters are ignored.

## Parameters

Path-level parameters (declared on the path item) apply to every operation under that path. An
operation-level parameter with the same `name` and `in` replaces the path-level one.

Each parameter's type comes from its `schema`; a parameter without a schema is typed as `string`.
Individual parameters are optional (`?`) unless they have `required: true` or are path parameters.

## Errors

With `--include-errors`, every response that isn't the success response becomes a key of `errors`:
explicit codes (`404`), ranges (`4XX`), `3xx` codes, and `default` when the operation also has a 2xx
response. A response with no content is `void`.

```ts
errors: {
	"404": components["schemas"]["Error"];
	default: components["schemas"]["Error"];
};
```

`errors` is never part of the request options. Read it with `ErrorsOf<Op>` (keyed by status) or
`ErrorOf<Op>` (the union of all bodies).

## Example

From this spec:

```yaml
/pets/{id}:
  parameters:
    - { name: id, in: path, required: true, schema: { type: integer } }
  get:
    parameters:
      - { name: X-Request-Id, in: header, schema: { type: string } }
      - { name: expand, in: query, schema: { type: boolean } }
    responses:
      '200':
        content:
          application/json:
            schema: { $ref: '#/components/schemas/Pet' }
```

the generator writes:

```ts
'/pets/{id}': {
	get: {
		params: {
			path: {
				id: number;
			};
			query?: {
				expand?: boolean;
			};
			header?: {
				'X-Request-Id'?: string;
			};
		};
		response: components['schemas']['Pet'];
	};
};
```

`params` is required because `path` is required. Names that aren't valid identifiers are quoted.

## Reading the shape in your own code

Because it is plain TypeScript, you can index into it directly:

```ts
type GetPet = paths['/pets/{id}']['get'];
type GetPetResponse = GetPet['response'];          // Pet
type GetPetPathParams = GetPet['params']['path'];  // { id: number }
```

Or use the helpers from `openapi-mini`: `Operation`, `ResponseOf`, `ErrorOf`, `ErrorsOf`,
`RequestOptions` and `PathsWithMethod`. See the [API reference](/reference/api/#types).

:::caution
If you build tooling on top of this shape, note that `params`, `body`, `response`, `errors` and the three
param locations are the only keys the client reads. They are part of the package's public contract.
:::
