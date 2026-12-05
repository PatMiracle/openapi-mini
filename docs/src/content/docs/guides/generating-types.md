---
title: Generating types
description: How to run the generator, what it reads from your spec and what it writes.
---

The generator turns an OpenAPI document into one TypeScript declaration file. You can run it from the
command line or call it from code.

## From the command line

```bash
npx openapi-mini <spec.yaml | spec.json | https://...> -o <output.ts>
```

- The input can be a **YAML or JSON file**, or an **http(s) URL**. JSON is valid YAML, so one parser
  handles both.
- `-o` (or `--output`) sets the output file. Missing folders are created. Without `-o` the types are
  printed to stdout, which is useful for piping or a quick look.
- The input must have an `openapi` field. Swagger 2.0 documents (`swagger: "2.0"`) are rejected.

See the [CLI reference](../../reference/cli/) for every option and error message.

## From code

`generate` takes a document that is already parsed and returns the TypeScript source as a string. Use
it when the spec comes from somewhere the CLI can't reach, or inside your own build script:

```ts title="scripts/gen-api.ts"
import { readFile, writeFile } from 'node:fs/promises';
import { parse } from 'yaml';
import { generate } from 'openapi-mini';

const doc = parse(await readFile('openapi.yaml', 'utf8'));
await writeFile('src/api.d.ts', generate(doc));
```

`generate` does no I/O and no validation. Pass it a valid OpenAPI 3.x object.

## What gets generated

The output file has three parts.

### `paths`

One entry per path, and inside it one entry per HTTP method (`get`, `put`, `post`, `delete`, `patch`,
`head`, `options`). Each operation has the same shape:

```ts
{
	params?: { path?: {...}; query?: {...}; header?: {...} };
	body?: RequestBodyType;
	response: ResponseType;
}
```

[The generated shape](../../reference/generated-shape/) describes exactly when each key appears and when it
is optional.

### `components`

Every schema under `components.schemas`, keyed by its name. A `$ref` to
`#/components/schemas/Pet` anywhere in the spec becomes `components["schemas"]["Pet"]`, so shared types
stay shared rather than being copied inline.

### Top-level aliases

For convenience, each schema also gets a short alias:

```ts
export type Pet = components['schemas']['Pet'];
```

Names are converted to PascalCase (`pet-status` → `PetStatus`). A schema whose name can't be turned
into a valid identifier, or that would clash with `paths`, `components` or an earlier alias, is still
in `components` but gets no alias.

## Documentation comments

`summary` and `description` on operations, parameters and properties become JSDoc comments, and
`deprecated: true` becomes `@deprecated`. Your editor shows them on hover and strikes through
deprecated fields:

```ts
'/pets': {
	/** List pets */
	get: { ... };
};
```

## Which request body and response are used

- **Request body:** the generator picks `application/json` if present, then any other media type
  containing `json`, then the first one listed. `body` is required only when `requestBody.required` is
  `true`.
- **Response:** the lowest 2xx status code is used (`200` before `201`). If there is no 2xx response,
  `default` is used. A response with no `content` becomes `void`; an operation with neither becomes
  `unknown`.

## Error responses

Error responses (4xx, 5xx) are not typed by default. Axios throws for them, and you get an
`AxiosError`. Pass `--include-errors` to type them: the bodies become `errors` on each operation, and
the query hooks type `error.response.data` from them.

```bash
npx openapi-mini openapi.yaml -o src/api.d.ts --include-errors
```

### Why errors are left out by default

In most API designs, errors don't vary from endpoint to endpoint. The API defines **one error
structure** and every operation returns it, whatever went wrong. Common examples are a
`{ code, message }` object, a `{ error: { ... } }` envelope, or the standard
[Problem Details](https://www.rfc-editor.org/rfc/rfc9457) format (`application/problem+json`):

```yaml
components:
  schemas:
    Error:
      type: object
      required: [code, message]
      properties:
        code: { type: string }
        message: { type: string }
```

With one shared shape, per-operation error types add little. Every operation would get the same
`errors` block, which repeats `400: Error; 404: Error; default: Error` across the whole file, makes
`api.d.ts` larger and harder to scan, and tells you nothing you didn't already know. It is simpler to
type that one structure once, where your app handles errors:

```ts
import { isAxiosError } from 'axios';
import type { components } from './api';

type ApiErrorBody = components['schemas']['Error'];

export function errorMessage(err: unknown): string {
	if (isAxiosError<ApiErrorBody>(err) && err.response) return err.response.data.message;
	return 'Something went wrong';
}
```

That helper works for every call, and a response interceptor on your Axios instance can use the same
type for logging or showing toasts.

### When to turn them on

Use `--include-errors` when error bodies really do differ between operations or status codes. For
example, a `422` that returns field-level validation errors while a `404` returns a plain message, or
an endpoint that returns a domain-specific error such as `{ reason: "insufficient_funds" }`. Then the
per-operation types let you handle each case with the right shape:

```ts
import type { ErrorsOf, Operation } from 'openapi-mini';
import type { paths } from './api';

type CreatePet = Operation<paths, '/pets', 'post'>;
type ValidationError = ErrorsOf<CreatePet>[422];
```

See [The generated shape](../../reference/generated-shape/#errors) for exactly which responses end up in
`errors`.

## `$ref` handling

| Reference | Result |
| --- | --- |
| `#/components/schemas/X` | `components["schemas"]["X"]` |
| Any other local ref (`#/components/parameters/...`, `#/components/responses/...`, `#/components/requestBodies/...`, path items) | Resolved and inlined |
| External refs (`other.yaml#/...`, URLs) | `unknown` |

To use a multi-file spec, bundle it into one document first (for example with
`npx @redocly/cli bundle`) and generate from the result.

## Re-generating

The output starts with `// Generated by openapi-mini. Do not edit by hand.` Treat it as a build
artifact that happens to be committed: change the spec, then regenerate. A
[CI check](../spec-first-workflow/#step-6-keep-the-types-in-sync-in-ci) can make sure nobody
forgets.
