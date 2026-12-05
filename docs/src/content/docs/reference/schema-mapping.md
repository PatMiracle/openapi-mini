---
title: Schema → TypeScript
description: How each JSON Schema / OpenAPI construct is converted to a TypeScript type.
---

This table lists every schema construct the generator understands and the TypeScript it produces.
Anything not listed becomes `unknown`.

## Primitives

| Schema | TypeScript |
| --- | --- |
| `type: string` | `string` |
| `type: string, format: binary` | `Blob` |
| `type: integer` / `type: number` | `number` |
| `type: boolean` | `boolean` |
| `type: 'null'` | `null` |
| `{}` or `true` | `unknown` |
| `false` | `never` |
| No `type`, no properties | `unknown` |

Other `format`s (`date-time`, `uuid`, `int64`…) don't change the type: a `date-time` is still a
`string`, since that is what arrives over JSON.

## Literals

| Schema | TypeScript |
| --- | --- |
| `enum: [a, b, c]` | `"a" \| "b" \| "c"` |
| `enum: [1, 2]` | `1 \| 2` |
| `enum: []` | `never` |
| `const: x` | `"x"` |

## Arrays and objects

| Schema | TypeScript |
| --- | --- |
| `type: array, items: X` | `X[]` |
| `type: object` with `properties` | `{ a: A; b?: B }`, with `?` on properties not listed in `required` |
| `type: object` with only `additionalProperties: X` | `Record<string, X>` |
| `additionalProperties: true` or `{}` | `Record<string, unknown>` |
| `type: object` with neither | `Record<string, unknown>` |
| `properties` *and* `additionalProperties` | `{ a: A; [key: string]: unknown }` |

A schema with `properties` or `additionalProperties` but no `type` is still treated as an object.

When an object has both named properties and `additionalProperties`, the index signature is widened to
`unknown`. TypeScript requires every named property to fit the index signature, and a narrower type
would often reject the named ones.

## Nullability

| Schema | TypeScript |
| --- | --- |
| `nullable: true` (OpenAPI 3.0) | `T \| null` |
| `type: [string, 'null']` (OpenAPI 3.1) | `string \| null` |
| `type: [string, integer]` | `string \| number` |

## Composition

| Schema | TypeScript |
| --- | --- |
| `allOf: [A, B]` | `A & B` |
| `allOf` plus sibling `properties` | `A & B & { ...siblings }` |
| `oneOf: [A, B]` | `A \| B` |
| `anyOf: [A, B]` | `A \| B` |

`discriminator` is not used; a `oneOf` with a discriminator is still a plain union. If each member has
a literal `const` or single-value `enum` on the discriminator property, TypeScript can narrow it
anyway.

## References

| `$ref` | TypeScript |
| --- | --- |
| `#/components/schemas/Pet` | `components["schemas"]["Pet"]` |
| Other local refs | The target schema, inlined |
| External refs | `unknown` |

JSON Pointer escapes (`~0`, `~1`) and percent-encoding in refs are decoded.

## Documentation

| Schema keyword | Output |
| --- | --- |
| `description` | JSDoc comment on the property or schema |
| `deprecated: true` | `@deprecated` tag |

Other keywords (`minLength`, `pattern`, `minimum`, `example`, `default`…) are validation or
documentation details and are not reflected in the types.
