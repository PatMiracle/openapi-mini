---
title: Limitations
description: What openapi-mini deliberately doesn't support, and what to do instead.
---

openapi-mini stays small by covering the common case well and leaving the rest out on purpose. If you
need one of these, a larger tool such as openapi-typescript may be a better fit.

## Not supported

| Feature | What happens | Workaround |
| --- | --- | --- |
| **Swagger 2.0** | The CLI rejects the document | Convert to OpenAPI 3 (for example with `swagger2openapi`) |
| **External `$ref`s** (other files, URLs) | The referenced type becomes `unknown` | Bundle the spec into one file first (`npx @redocly/cli bundle`) |
| **Multiple success types** | Only the lowest 2xx code is used | Put the variants in a `oneOf` on one response |
| **Non-JSON bodies** | The JSON media type's schema is preferred, otherwise the first one's; the client always sends `body` as Axios `data` | Pass a `FormData` or set headers through `config` |
| **Cookie parameters** | Ignored | Rely on the browser or set `withCredentials` on the Axios instance |
| **`discriminator`** | Ignored; `oneOf` is a plain union | Give each member a `const` on the tag property |
| **Validation keywords** (`minLength`, `pattern`, `format`…) | Not reflected in types | Validate at runtime |
| **Query param `style` / `explode`** | Not applied; Axios serialises `params` | Set `paramsSerializer` on the Axios instance |

## Types are compile-time only

Generated types describe what the spec promises. They don't check what the server actually sends. If
the server breaks its contract, your code will receive data that doesn't match its types. For data
you don't control, add runtime validation at the boundary.

## React only, for the hooks

`openapi-mini/query` uses `@tanstack/react-query`. The client itself is framework-agnostic and works
in Node, Vue, Svelte or anywhere Axios runs. With another TanStack Query adapter, call the client from
your own `queryFn`.
