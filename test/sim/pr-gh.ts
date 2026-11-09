import { chmodSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// What the fake gh remembers between calls; a test edits it through `GhFake.update`.
export type GhState = {
	authed: boolean;
	nextNumber: number;
	// `gh pr create` stores the PR and then fails, as if the connection dropped after GitHub answered.
	createDropsAfterStoring: boolean;
	// The next N `gh pr view` calls fail as if the network were down.
	failViews: number;
	prs: {
		number: number;
		url: string;
		state: "OPEN" | "CLOSED" | "MERGED";
		head: string;
		base: string;
		title: string;
		body: string;
		mergeSha: string | null;
	}[];
};

export type GhCall = { args: string[]; cwd: string };

// The script is plain node with its state in a JSON file, so every call (also from a child process on
// the "remote" machine) sees the same GitHub.
const SCRIPT = (dir: string) => `#!${process.execPath}
const fs = require("node:fs");
const statePath = ${JSON.stringify(join(dir, "state.json"))};
const logPath = ${JSON.stringify(join(dir, "calls.jsonl"))};
const args = process.argv.slice(2);
fs.appendFileSync(logPath, JSON.stringify({ args, cwd: process.cwd() }) + "\\n");
const state = JSON.parse(fs.readFileSync(statePath, "utf8"));
const save = () => fs.writeFileSync(statePath, JSON.stringify(state));
const flag = (name) => args[args.indexOf(name) + 1];
const fail = (code, text) => { process.stderr.write(text + "\\n"); process.exit(code); };

if (args[0] === "--version") { console.log("gh version 2.50.0 (fake)"); process.exit(0); }
if (!state.authed) {
  fail(4, "To get started with GitHub CLI, please run:  gh auth login\\nAlternatively, populate the GH_TOKEN environment variable with a GitHub API authentication token.");
}
if (args[0] === "pr" && args[1] === "view") {
  if (state.failViews > 0) {
    state.failViews--;
    save();
    fail(1, "error connecting to api.github.com");
  }
  const ref = args[2];
  const found = [...state.prs].reverse().find((pr) => pr.head === ref || pr.url === ref || String(pr.number) === ref);
  if (!found) fail(1, 'no pull requests found for branch "' + ref + '"');
  console.log(JSON.stringify({ url: found.url, number: found.number, state: found.state, mergeCommit: found.mergeSha ? { oid: found.mergeSha } : null, baseRefName: found.base }));
  process.exit(0);
}
if (args[0] === "pr" && args[1] === "create") {
  const head = flag("--head");
  if (state.prs.some((pr) => pr.head === head && pr.state === "OPEN")) {
    fail(1, "a pull request for branch \\"" + head + "\\" already exists");
  }
  const number = state.nextNumber++;
  const pr = { number, url: "https://github.com/acme/demo/pull/" + number, state: "OPEN", head, base: flag("--base"), title: flag("--title"), body: flag("--body"), mergeSha: null };
  state.prs.push(pr);
  save();
  if (state.createDropsAfterStoring) fail(1, "error connecting to api.github.com");
  console.log(pr.url);
  process.exit(0);
}
fail(2, "unsupported fake gh command: " + args.join(" "));
`;

export const ghFake = (dir: string) => {
	mkdirSync(dir, { recursive: true });
	const state: GhState = {
		authed: true,
		nextNumber: 7,
		createDropsAfterStoring: false,
		failViews: 0,
		prs: [],
	};
	const statePath = join(dir, "state.json");
	const logPath = join(dir, "calls.jsonl");
	const script = join(dir, "gh");

	writeFileSync(statePath, JSON.stringify(state));
	writeFileSync(logPath, "");
	writeFileSync(script, SCRIPT(dir));
	chmodSync(script, 0o755);

	const read = (): GhState => JSON.parse(readFileSync(statePath, "utf8"));

	return {
		dir,
		read,
		update: (change: (state: GhState) => void) => {
			const current = read();
			change(current);
			writeFileSync(statePath, JSON.stringify(current));
		},
		calls: (): GhCall[] =>
			readFileSync(logPath, "utf8")
				.split("\n")
				.filter((line) => line !== "")
				.map((line) => JSON.parse(line)),
	};
};

export type GhFake = ReturnType<typeof ghFake>;
