import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { customEffect } from "../../src/effects/index.js";
import {
	realScripts,
	type ScriptResult,
	type Scripts,
} from "../../src/script/index.js";
import { characterize } from "../fakes/characterize.js";
import { customPorts } from "../fakes/custom-ports.js";

let root = "";
let repo = "";
let worktree = "";

const effects = (dir: string, files: Record<string, string>) =>
	Promise.all(
		Object.entries(files).map(async ([name, text]) => {
			await mkdir(path.join(dir, ".gaffer/effects"), { recursive: true });
			await writeFile(path.join(dir, ".gaffer/effects", name), text);
		}),
	);

// A task claimed into `worktree`, run with the real runner; `results` records each run.
const runReal = async (params: Record<string, unknown>) => {
	const results: ScriptResult[] = [];
	const scripts: Scripts = {
		...realScripts,
		run: async (request, signal) => {
			const result = await realScripts.run(request, signal);
			results.push(result);
			return result;
		},
	};
	const setup = customPorts([], [], { scripts });
	const effect = customEffect(setup.ports, {
		timeoutSeconds: 20,
		pass: "review",
		fail: "building",
		...params,
	});
	const outcome = await characterize(effect, {
		taskId: setup.taskId,
		repoPath: repo,
		worktreePath: worktree,
	});

	return { outcome, results };
};

beforeEach(async () => {
	root = await realpath(await mkdtemp(path.join(tmpdir(), "gaffer-custom-")));
	repo = path.join(root, "repo");
	worktree = path.join(root, "wt");
	await mkdir(worktree, { recursive: true });
	await effects(repo, {
		"hello.mjs": "console.log(process.env.GAFFER_TASK_KEY, process.cwd())",
		"bad.mjs": 'process.stderr.write("bad\\u0000x"); process.exit(4)',
	});
	await effects(worktree, { "hello.mjs": "process.exit(9)" });
});

afterEach(async () => {
	await rm(root, { recursive: true, force: true });
});

describe("a custom effect with the real runner", () => {
	it("runs the root's script in the worktree", async () => {
		const { outcome, results } = await runReal({ script: "hello" });

		expect(outcome.goto).toBe("review");
		expect(results[0]).toMatchObject({
			code: 0,
			stdout: { text: `ABC-1 ${worktree}\n` },
		});
	}, 30_000);

	it("routes a failing script with its cleaned stderr", async () => {
		const { outcome } = await runReal({ script: "bad" });

		expect(outcome.goto).toBe("building");
		expect(outcome.data?.reason).toBe("custom script bad failed: exit 4: badx");
	}, 30_000);

	it("parks a removed worktree", async () => {
		await rm(worktree, { recursive: true });
		const { outcome } = await runReal({ script: "hello" });

		expect(outcome.data?.reason).toBe(
			`custom script hello failed: working directory ${worktree} does not exist`,
		);
	}, 30_000);

	it("runs a shell command with the GAFFER env and both streams apart", async () => {
		const passed = await runReal({
			command: 'echo "$GAFFER_TASK_KEY $PWD"; echo err >&2',
		});
		const failed = await runReal({ command: "echo boom >&2; exit 5" });

		expect(passed.results[0]).toMatchObject({
			code: 0,
			stdout: { text: `ABC-1 ${worktree}\n` },
			stderr: { text: "err\n" },
		});
		expect(failed.outcome.data?.reason).toMatch(
			/^custom command [0-9a-f]{12} failed: exit 5: boom$/u,
		);
	}, 30_000);
});
