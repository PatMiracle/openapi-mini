---
title: CLI
description: Options, input sources and error messages of the openapi-mini command.
---

```
openapi-mini <spec.yaml | spec.json | https://...> -o <output.ts> [--include-errors]
```

## Arguments

| Argument | Description |
| --- | --- |
| `<input>` | Path to a YAML or JSON file, or an `http://` / `https://` URL. The first positional argument is used. |
| `-o`, `--output <file>` | Where to write the types. Parent folders are created. Without it, the types are printed to stdout. |
| `--include-errors` | Also type each operation's non-2xx responses as `errors`. See [the generated shape](/reference/generated-shape/#errors). |
| `-h`, `--help` | Print usage. Also shown when run with no arguments. |

On success with `-o`, a confirmation line (`✔ input → output`) is printed to **stderr**, so stdout
stays clean when you pipe.

## Examples

```bash
# Local YAML file
npx openapi-mini openapi.yaml -o src/api.d.ts

# Remote JSON spec served by your backend
npx openapi-mini http://localhost:3000/openapi.json -o src/api.d.ts

# Also type error responses
npx openapi-mini openapi.yaml -o src/api.d.ts --include-errors

# Print to stdout
npx openapi-mini openapi.yaml | less
```

## Errors

The CLI exits with code `1` and prints a message for:

| Message | Cause |
| --- | --- |
| `Missing input file.` | No positional argument was given |
| `Unknown option <flag>.` | An argument starting with `-` isn't a known option |
| `GET <url> failed: <status>` | The URL returned a non-2xx status |
| `<input> does not look like an OpenAPI 3.x document (no "openapi" field).` | The file parsed, but isn't OpenAPI 3.x. Swagger 2.0 documents land here. |
| A YAML parse error | The file isn't valid YAML or JSON |
| A file system error | The input doesn't exist or the output can't be written |

URL fetching uses the global `fetch`, so it needs Node 18 or newer and sends no auth headers. For a
protected spec, download it first and pass the file.
