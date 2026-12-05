#!/usr/bin/env node
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import { parse } from "yaml";
import { generate } from "./generate.js";

const USAGE = `Usage: openapi-mini <spec.yaml | spec.json | https://...> -o <output.ts> [--include-errors]

Converts an OpenAPI 3.x spec (YAML or JSON) into TypeScript types.
Without -o the result is printed to stdout.

Options:
  -o, --output <file>  Write the types to <file>
  --include-errors     Also type non-2xx responses as \`errors\` on each operation`;

async function main() {
  const args = process.argv.slice(2);
  if (args.length === 0 || args.includes("-h") || args.includes("--help")) {
    console.log(USAGE);
    return;
  }

  let input: string | undefined;
  let output: string | undefined;
  let includeErrors = false;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "-o" || args[i] === "--output") output = args[++i];
    else if (args[i] === "--include-errors") includeErrors = true;
    else if (args[i].startsWith("-")) throw new Error(`Unknown option ${args[i]}.\n\n` + USAGE);
    else input ??= args[i];
  }
  if (!input) throw new Error("Missing input file.\n\n" + USAGE);

  const text = /^https?:\/\//.test(input)
    ? await fetch(input).then((r) => {
        if (!r.ok) throw new Error(`GET ${input} failed: ${r.status}`);
        return r.text();
      })
    : await readFile(input, "utf8");

  // JSON is valid YAML, so one parser handles both.
  const doc = parse(text);
  if (!doc?.openapi) throw new Error(`${input} does not look like an OpenAPI 3.x document (no "openapi" field).`);

  const ts = generate(doc, { includeErrors });
  if (!output) {
    process.stdout.write(ts);
    return;
  }
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, ts);
  console.error(`✔ ${input} → ${output}`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
