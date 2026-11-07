# AGENTS.md

Instructions for coding agents in repo.

## Project

gaffer-bb: wrapper for Gaffer in bb.

TypeScript. Toolchain (runtime, package manager, test runner, type check) in `docs/adr/`. One task at time.

## Language

All artifacts English: code, identifiers, comments, docs, ADRs, commits, tests, agent instructions.

## Communication

- Answer question asked. *Why*/*cause*: answer from code, logs, existing output. No commands, tests, reviews without user approval.
- Hypothesis: mark as hypothesis, state what confirms it. Never present guess as cause.
- Multi-step change: send short plan + task list first. Wait approval.
- "Stop" or "change nothing" holds until user lifts it.

## Code Quality

Readable, modular, easy change, split by responsibility. No needless abstraction.

- Strict TypeScript. No `any`; use `unknown` + narrowing.
- Validate data at boundaries: user input, files, network, agent output.
- Side effects (filesystem, git, processes, network) behind small replaceable interfaces. Core logic testable without them.

## Code Style

- Names ≥ 3 chars. Name strings say what they name: `taskId`, `projectName`, `threadId`.
- Type names no suffix: `Task`, not `TaskDef`.
- No `as` casts. No fallbacks types already cover (`?? null`, `= {}`).
- Generic params default `unknown`: `Result<Data = unknown>`.
- Fixed string sets: `enum`, or library constant.
- Every `if` and `for` body in `{}`. Blank line between logical blocks.
- Short functions: `const name = (…) => …`. No classes, DI, factories, managers.
- File ≤ ~60 lines. Comment only where name not enough.
- Module = folder with `index.ts`. Modules import each other only through it; files inside module import each other directly.
- In module: types in `types.ts`, SQL in `sql.ts`, functions in files by responsibility.

## Minimal Changes

Smallest correct change. Never:

- refactor, rename, reformat unrelated code;
- change public APIs without need;
- add dependencies without clear reason;
- change unrelated behavior.

Keep existing architecture unless ADR documents reason to change.

New generated, local, secret files (dependencies, build/test output, caches, env files): update `.gitignore` same commit.

## ADR Rules

Before significant architectural decision:

1. Read ADRs in `docs/adr/`.
2. Check if decision already documented.
3. New decision: write ADR before or with implementation, status `Proposed`. Add row to `docs/adr/README.md`.
4. `Proposed` ADR: edit freely while step in review. Step accepted: status `Accepted`.
5. Never rewrite accepted ADR decision. Supersede with new ADR, mark old superseded.

Significant: dependencies, toolchain, module boundaries, public interfaces, data formats, persistence, workflow.

Format:

- File: `docs/adr/NNNN-kebab-case-title.md`, sequential numbers.
- Title: `# ADR NNNN: Title`.
- Sections: `## Status`, `## Context`, `## Decision`, optional `## Alternatives`, `## Consequences`.
- Short. One decision per ADR.

`docs/adr/` = persistent architectural memory.

## Testing

- Behavior change ships with tests same commit.
- Tests deterministic: no real network, no real model calls, no wall-clock or machine-specific paths.
- Tests hitting real external services: opt-in, outside default test command, run only with explicit user approval.
- Unit tests (one module): `src/<module>/*.test.ts`, next to code.
- Integration tests (several modules): `test/integration/*.integration.test.ts`. Shared fixtures and setup stay in `test/`.
- Coverage: `npm run coverage`.

## Workflow

`inspect → plan → implement → validate → commit → report`

Before every commit: `npm run check` passes.

Docs, ADR index rows, README updates go same commit as behavior they describe. Check `README.md`, `docs/`, `docs/adr/README.md` for stale text before commit.

One commit = one understandable unit. Conventional Commit: `<type>(<scope>): <short description>`, lowercase, type one of `feat`, `fix`, `docs`, `refactor`, `test`, `chore`.

`AGENTS.md` changes: own `docs(agents): ...` commit, never with `.gitignore`, code, other changes.

No push without user approval.

## Environment

- Parallel agents in one checkout: disjoint file sets. Coordinating agent owns shared files: `README.md`, `docs/adr/README.md`, `AGENTS.md`.
