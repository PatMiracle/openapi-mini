---
name: git-commit
description: Review the current changes and write a Conventional Commits message plus the exact git commands for the user to run themselves. Use when the user asks for a commit message, asks what to commit, or wants to commit their work. Never runs any git command that changes the repository.
---

# git-commit

Your job is to **suggest**. The user runs every git write command themselves.

## Hard rule: read-only git only

You may run only these git commands:

`git status`, `git diff` (including `--staged`, `--stat`, `--name-only`), `git log`, `git show`, `git branch --show-current`, `git rev-parse`, `git ls-files`, `git check-ignore`.

**Never run** a command that changes the repository, the index, refs, config or the working tree. That includes `add`, `commit`, `push`, `pull`, `fetch`, `init`, `reset`, `restore`, `checkout`, `switch`, `stash`, `rm`, `mv`, `tag`, `merge`, `rebase`, `cherry-pick`, `revert`, `clean` and `config` (writing). Don't run them even if the user seems to imply it in the same message. Give them the command instead.

Don't edit project files as part of this skill either. List fixes for the user to approve.

## Steps

1. **Check the repo.** Run `git rev-parse --is-inside-work-tree`. If this isn't a git repository, say so and give the commands to set one up (`git init`, plus a `.gitignore` if one is missing). Then stop.
2. **Gather the changes.**
   - Run `git status --short` and `git branch --show-current`.
   - Read `git diff --staged`. If nothing is staged, read `git diff` and the untracked files, and say the message assumes they'll stage everything you list.
   - Run `git log --oneline -10` to match the repo's existing style and scopes.
3. **Review before writing the message.** Look for things that shouldn't be committed or are likely mistakes:
   - Secrets, tokens, `.env` files, credentials.
   - `node_modules/`, build output or other generated files that should be in `.gitignore`. In this repo `dist/` is build output: it's published to npm but normally not committed.
   - Leftover `console.log` or debug code, `TODO`s added in this change, commented-out code.
   - Unrelated changes mixed together, which should become separate commits.
   - Source changes without matching test, example or README updates where those are clearly needed. In this repo a change to the generated type shape needs `src/generate.ts`, `src/client.ts`, `src/query.ts` and the README to agree (see CLAUDE.md).
   - `package.json` changes without a matching `package-lock.json` change, or the reverse.
4. **Write the message(s)** following the format below. If the changes are unrelated, propose several commits in order, each with its own file list.

## Conventional Commits format

```
<type>(<scope>)!: <description>

<body>

<footer(s)>
```

- **type** (required): `feat` (new feature) · `fix` (bug fix) · `docs` · `style` (formatting only) · `refactor` (no behaviour change) · `perf` · `test` · `build` (build system, dependencies, packaging) · `ci` · `chore` (other maintenance) · `revert`.
- **scope** (optional): the area changed, in lowercase. For this repo use `generator`, `client`, `query`, `cli`, `deps` or `release`. Leave it out when the change spans many areas.
- **`!`** after the type or scope marks a breaking change. Also add a `BREAKING CHANGE: <what breaks and how to migrate>` footer.
- **description**: imperative mood ("add", not "added"), lowercase first letter, no full stop, and at most 72 characters for the whole first line.
- **body** (optional): what changed and *why*, wrapped at 72 characters. Separate it from the subject with a blank line. Leave it out for trivial changes.
- **footers** (optional): `BREAKING CHANGE: …`, `Refs: #123`, `Closes #123`.

Examples:

```
fix(cli): move yaml to runtime dependencies

The CLI imports yaml at runtime, but it was a devDependency, so
`npx openapi-mini` failed with "Cannot find package 'yaml'".
```

```
feat(query)!: rename useMutation options argument

BREAKING CHANGE: the third argument of $api.useMutation is now
`mutationOptions`. Rename it at every call site.
```

## What to reply with

Use this order and keep it short:

1. **Suggested fixes** (if any): a numbered list of problems found in step 3, each with the file and what to do. Say if any of them should be fixed *before* committing. If there are none, say so in one line.
2. **Commit message**: in a code block, exactly as it should be committed.
3. **Commands**: in a code block, ready to paste. Use `git add` with explicit paths rather than `git add .` when only some files belong in the commit. Pass the message with one `-m` per paragraph, which works in both PowerShell and bash:

   ```bash
   git add package.json package-lock.json
   git commit -m "fix(cli): move yaml to runtime dependencies" -m "The CLI imports yaml at runtime, but it was a devDependency, so npx openapi-mini failed."
   ```

   Inside `-m "..."`, avoid backticks (PowerShell's escape character) and `$` (both shells expand it), or switch to single quotes.

   For several commits, give one block per commit in the order to run them. Don't include `git push` unless the user asks.
