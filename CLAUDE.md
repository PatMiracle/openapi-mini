# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run build        # tsc src/ → dist/
npm test             # build → generate example/api.d.ts + api-errors.d.ts → type-check example/ → node --test test/
```

Tests import from `dist/`, not `src/`, so always build before running them. To run one test:

```bash
npm run build && node --test --test-name-pattern="buildUrl" test/
```

Run the CLI locally: `node dist/cli.js example/petstore.yaml -o example/api.d.ts` (same as `npm run example:gen`).

## Two kinds of test

- **Runtime tests** in `test/run.test.mjs` (`node:test`): `buildUrl`, the client against a fake axios adapter, and string matches on `generate()` output.
- **Type-level tests**: `example/usage.tsx` is type-checked (`tsconfig.example.json`, `noEmit`) against `example/api.d.ts`, which is generated from `example/petstore.yaml`. `example/errors.tsx` does the same against `example/api-errors.d.ts`, generated from the same spec with `--include-errors`. Most of this library is TypeScript types, so this step is where type regressions show up. If a change affects what users can type, add cases to `usage.tsx`, including `// @ts-expect-error` lines for calls that must be rejected. Don't edit `example/api.d.ts` or `example/api-errors.d.ts` by hand; `npm test` regenerates them.

## Architecture

The package has three parts that all depend on **one shared shape**:

```ts
paths[path][method] = { params?: { path?, query?, header? }; body?: T; response: T; errors?: { [status]: T } }
```

`errors` is only emitted with `generate(doc, { includeErrors: true })` / `--include-errors`, and only for operations that declare a non-2xx response (or a `default` alongside a 2xx).

- `src/generate.ts` produces this shape from an OpenAPI 3.0/3.1 document (YAML or JSON, already parsed). It reads the document as `any` and doesn't model the spec. `$ref`s to `#/components/schemas/X` become `components["schemas"]["X"]`. Other local refs are inlined, and external refs become `unknown`. A param group, or `params` itself, is optional only when nothing inside it is required. Path params are always required.
- `src/client.ts` consumes the shape at the type level: `PathsWithMethod`, `Operation`, `RequestInput = Omit<Op, "response" | "errors">`, `RequestOptions = RequestInput & { config }`, `ResponseOf`, and `ErrorOf`/`ErrorsOf` (`unknown`/`{}` when there are no `errors`). Anything that computes request options must go through `RequestInput` so `errors` never becomes an option. `RequestArgs` makes the options argument optional only when the operation needs no required params or body. At runtime, `createClient` maps `params.path` → `buildUrl`, `params.query` → axios `params`, `params.header` → headers, `body` → `data`, and spreads `config` (any `AxiosRequestConfig`) underneath.
- `src/query.ts` wraps a `Client` in TanStack Query hooks. Query keys are `[keyPrefix, path, params]`, so `queryKey(path)` with no params gives `[prefix, path, {}]`. `queryFn` passes TanStack's `AbortSignal` through to axios. Hook errors are `ApiError<Op> = AxiosError<ErrorOf<Op>>`.

**If you rename or restructure any key of the generated shape** (`params`, `body`, `response`, `errors`, or the param locations), update `generate.ts`, the types in `client.ts`/`query.ts`, the runtime mapping in `createClient`, and the README together.

## Package constraints

- Two entry points: `"."` (`src/index.ts`: generator and client) and `"./query"` (`src/query.ts`). `@tanstack/react-query` is an **optional** peer dependency, so nothing reachable from `index.ts` may import it. `axios` is a required peer, and `client.ts` imports only its types.
- `yaml` is the only runtime `dependency`, and only `src/cli.ts` uses it. The CLI parses JSON with the YAML parser too, since JSON is valid YAML.
- ESM with `NodeNext` resolution: relative imports in `src/` must end in `.js`.
- Only `dist/` is published (`files` in package.json). Supported OpenAPI features are listed in the README. Swagger 2.0 and external `$ref`s are deliberately out of scope. Typed error responses are opt-in (`--include-errors`) so the default output stays unchanged.
