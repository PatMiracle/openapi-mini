# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run build        # tsc src/ → dist/
npm test             # build → generate example/api.d.ts → type-check example/ → node --test test/
```

Tests import from `dist/`, not `src/`, so always build before running them. To run one test:

```bash
npm run build && node --test --test-name-pattern="buildUrl" test/
```

Run the CLI locally: `node dist/cli.js example/petstore.yaml -o example/api.d.ts` (same as `npm run example:gen`).

## Two kinds of test

- **Runtime tests** in `test/run.test.mjs` (`node:test`): `buildUrl`, the client against a fake axios adapter, and string matches on `generate()` output.
- **Type-level tests**: `example/usage.tsx` is type-checked (`tsconfig.example.json`, `noEmit`) against `example/api.d.ts`, which is generated from `example/petstore.yaml`. Most of this library is TypeScript types, so this step is where type regressions show up. If a change affects what users can type, add cases to `usage.tsx`, including `// @ts-expect-error` lines for calls that must be rejected. Don't edit `example/api.d.ts` by hand; `npm test` regenerates it.

## Architecture

The package has three parts that all depend on **one shared shape**:

```ts
paths[path][method] = { params?: { path?, query?, header? }; body?: T; response: T }
```

- `src/generate.ts` produces this shape from an OpenAPI 3.0/3.1 document (YAML or JSON, already parsed). It reads the document as `any` and doesn't model the spec. `$ref`s to `#/components/schemas/X` become `components["schemas"]["X"]`. Other local refs are inlined, and external refs become `unknown`. A param group, or `params` itself, is optional only when nothing inside it is required. Path params are always required.
- `src/client.ts` consumes the shape at the type level: `PathsWithMethod`, `Operation`, `RequestOptions = Omit<Op, "response"> & { config }`, and `ResponseOf`. `RequestArgs` makes the options argument optional only when the operation needs no required params or body. At runtime, `createClient` maps `params.path` → `buildUrl`, `params.query` → axios `params`, `params.header` → headers, `body` → `data`, and spreads `config` (any `AxiosRequestConfig`) underneath.
- `src/query.ts` wraps a `Client` in TanStack Query hooks. Query keys are `[keyPrefix, path, params]`, so `queryKey(path)` with no params gives `[prefix, path, {}]`. `queryFn` passes TanStack's `AbortSignal` through to axios.

**If you rename or restructure any key of the generated shape** (`params`, `body`, `response`, or the param locations), update `generate.ts`, the types in `client.ts`/`query.ts`, the runtime mapping in `createClient`, and the README together.

## Package constraints

- Two entry points: `"."` (`src/index.ts`: generator and client) and `"./query"` (`src/query.ts`). `@tanstack/react-query` is an **optional** peer dependency, so nothing reachable from `index.ts` may import it. `axios` is a required peer, and `client.ts` imports only its types.
- `yaml` is the only runtime `dependency`, and only `src/cli.ts` uses it. The CLI parses JSON with the YAML parser too, since JSON is valid YAML.
- ESM with `NodeNext` resolution: relative imports in `src/` must end in `.js`.
- Only `dist/` is published (`files` in package.json). Supported OpenAPI features are listed in the README. Swagger 2.0, external `$ref`s and typed error responses are deliberately out of scope.
