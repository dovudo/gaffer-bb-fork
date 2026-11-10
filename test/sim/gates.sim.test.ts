import { afterEach, describe, expect, it, vi } from "vitest";
import { draftOf } from "../../src/contract/fixtures.js";
import { saveDraft } from "../../src/contract/index.js";
import { reportOf } from "../../src/evaluator/fixtures.js";
import {
	evaluate,
	evalWorld,
	flowSpec,
	PARAMS,
	startBuild,
} from "./evaluate-world.js";
import type { World } from "./review-world.js";
import {
	CLAIM_V8,
	CLEAN_PROGRESS,
	doneReport,
	MINUTE,
	type WaitWorld,
	waitWorld,
	writeProgress,
} from "./wait-world.js";

// Gates instead of a general human check (ADR 0056) over the whole engine: the real ops.v4 and claude-sol.v8
// files as specs, the real store, projection, effects, lifecycle and verdict tool, a fake core and fake bb
// threads. Part 3 runs the evaluate effect itself over every combination of the facts that decide a route.
vi.setConfig({ testTimeout: 60_000 });

let current: WaitWorld | undefined;
let single: World | undefined;

afterEach(() => {
	current?.w.cleanup();
	current = undefined;
	single?.reset();
	single = undefined;
});

const COMPLETED = "Completed without a human check: all 2 criteria passed";

type Kind = "gates" | "no gates" | "owner" | "none";

const contractFor = (kind: Kind) => {
	const draft = draftOf();

	switch (kind) {
		case "gates":
			return draft;
		case "no gates":
			return { ...draft, gates: [] };
		case "owner":
			return {
				...draft,
				gates: [],
				criteria: [
					...draft.criteria,
					{
						id: "c3",
						text: "The owner likes the wording",
						check: { kind: "owner" as const, how: "ask the owner" },
					},
				],
			};
		case "none":
			return null;
	}
};

const report = (kind: Kind, over: Record<string, unknown> = {}) => {
	const base = reportOf(["passed", "passed"], over);

	return kind === "owner"
		? {
				...base,
				criteria: [
					...base.criteria,
					{ id: "c3", status: "pending", evidence: null },
				],
			}
		: base;
};

const NEEDS = (text: string) =>
	`Round 1: working on c1, c2\n\n## Done\nprepared everything\n\n## Needs owner\n${text}\n`;

type Open = {
	flow?: URL;
	humanCheck: "always" | "gated";
	kind?: Kind;
	settings?: Record<string, unknown>;
};

// A project on the flow, one task with the contract of the kind given, started.
const open = async (options: Open) => {
	const { kind = "no gates" } = options;

	current = await waitWorld({
		contract: false,
		settings: { humanCheck: options.humanCheck, ...options.settings },
		...(options.flow ? { flow: options.flow } : {}),
	});

	const x = current;
	const draft = contractFor(kind);

	if (draft) {
		const saved = saveDraft(x.w.store, x.w.taskOf(x.key).id, draft);

		expect(saved.ok).toBe(true);
	}

	if (options.flow === CLAIM_V8) {
		await x.w.act(x.key, "plan");
		await x.w.act(x.key, "start");
	} else {
		await x.click("start");
	}

	return x;
};

// The builder ends its turn, the evaluator reports, the engine settles.
const finish = async (
	x: WaitWorld,
	options: { progress?: string | null; verdict?: unknown },
) => {
	if (options.progress !== null) {
		writeProgress(x.w, x.key, options.progress ?? CLEAN_PROGRESS);
	}

	x.verdicts.push(options.verdict ?? doneReport());

	if (x.w.dataOf(x.key).branch) {
		x.w.agentCommit(x.key);
		await x.w.agentIdle(x.key, 1000);
	} else {
		await x.built();
	}
};

const completed = (x: WaitWorld) =>
	x.w.systemOf(x.key).filter((body) => body.includes("without a human check"));

describe("1. the operations flow (ops.v4)", () => {
	it("always: a clean done waits for the person in check, as before", async () => {
		const x = await open({ humanCheck: "always" });
		await finish(x, {});

		expect(x.w.stageOf(x.key)).toBe("check");
		expect(completed(x)).toEqual([]);
		await x.w.time(2 * MINUTE);
		expect(x.w.pushed).toHaveLength(1);
	});

	it("gated: a clean done ends in done, says so, and nobody is asked", async () => {
		const x = await open({ humanCheck: "gated" });
		await finish(x, {});

		expect(x.w.stageOf(x.key)).toBe("done");
		expect(completed(x)).toEqual([COMPLETED]);
		expect(
			x.w.commentsOf(x.key).find((c) => c.body === COMPLETED)?.author,
		).toBe("Evaluator");
		await x.w.time(2 * MINUTE);
		expect(x.w.pushed).toEqual([]);
		expect(x.w.v.warnings).toEqual([]);
	});

	it("gated: the evaluator's gate stops the task in check", async () => {
		const x = await open({ humanCheck: "gated", kind: "gates" });
		await finish(x, {
			progress: NEEDS("run `make deploy` after reading the diff"),
			verdict: reportOf(["passed", "passed"], { gate: true }),
		});

		expect(x.w.stageOf(x.key)).toBe("check");
		expect(completed(x)).toEqual([]);
		await x.w.time(2 * MINUTE);
		expect(x.w.pushed).toHaveLength(1);
	});

	it("gated: an owner criterion nobody confirmed stops it", async () => {
		const x = await open({ humanCheck: "gated", kind: "owner" });
		await finish(x, { verdict: report("owner") });

		expect(x.w.stageOf(x.key)).toBe("check");
		expect(completed(x)).toEqual([]);
	});

	it("gated: a contract with gates and an action the builder prepared stops it even when the evaluator forgot the gate", async () => {
		const x = await open({ humanCheck: "gated", kind: "gates" });
		await finish(x, {
			progress: NEEDS("send the first report to the team: `bb send report`"),
		});

		expect(x.w.stageOf(x.key)).toBe("check");
		expect(completed(x)).toEqual([]);
		expect(x.w.systemOf(x.key).join("\n")).toContain(
			"the builder left work for the owner: send the first report to the team",
		);
	});

	it("gated: a contract with gates and no PROGRESS.md stops it", async () => {
		const x = await open({ humanCheck: "gated", kind: "gates" });
		await finish(x, { progress: null });

		expect(x.w.stageOf(x.key)).toBe("check");
		expect(x.w.systemOf(x.key).join("\n")).toContain("no PROGRESS.md");
	});

	it("gated: gates in the contract with nothing left under Needs owner finish by themselves", async () => {
		const x = await open({ humanCheck: "gated", kind: "gates" });
		await finish(x, { progress: NEEDS("none") });

		expect(x.w.stageOf(x.key)).toBe("done");
		expect(completed(x)).toEqual([COMPLETED]);
	});

	it("gated: a task without a contract has no evaluator and waits in check (plain)", async () => {
		const x = await open({ humanCheck: "gated", kind: "none" });
		await finish(x, { verdict: null });

		expect(x.w.stageOf(x.key)).toBe("check");
		expect(
			x.w.fake.spawned.filter((input) => input.title.startsWith("Evaluate ")),
		).toEqual([]);
		expect(completed(x)).toEqual([]);
	});

	it("gated: two rounds, the last one clean: done, one completion comment", async () => {
		const x = await open({ humanCheck: "gated" });
		await finish(x, {
			verdict: reportOf(["passed", "failed"], {
				verdict: "continue",
				next: "c2: make the report render",
			}),
		});
		expect(x.w.stageOf(x.key)).toBe("working");

		await finish(x, {});

		expect(x.w.stageOf(x.key)).toBe("done");
		expect(completed(x)).toEqual([COMPLETED]);
	});

	it("the project's setting is read when the task runs: the same flow, the other mode, a restart in between", async () => {
		const x = await open({ humanCheck: "always" });

		x.w.store.updateSettings(x.w.project.id, { humanCheck: "gated" });
		x.w.restart();
		await finish(x, {});

		expect(x.w.stageOf(x.key)).toBe("done");
	});
});

describe("2. the code flow (claude-sol.v8)", () => {
	it("always: a clean done goes to the approval gate and waits for the person's approval", async () => {
		const x = await open({ flow: CLAIM_V8, humanCheck: "always" });
		await finish(x, {});

		expect(x.w.stageOf(x.key)).toBe("review");
		expect(completed(x)).toEqual([]);
	});

	it("always with auto-approve when-green: the gate auto-approves only because the evaluator passed this commit", async () => {
		const x = await open({
			flow: CLAIM_V8,
			humanCheck: "always",
			settings: { delivery: "pr", autoApprove: "when-green" },
		});
		await finish(x, {});

		expect(x.w.stageOf(x.key)).toBe("pr_open");
		expect(x.w.systemOf(x.key).join("\n")).toContain("Auto-approved");
		expect(x.w.dataOf(x.key).judgedDone?.sha).toMatch(/^[0-9a-f]{7,}$/);
		expect(completed(x)).toEqual([]);
	});

	it("always with when-green: an evaluator that needs the owner never lets the gate auto-approve", async () => {
		const x = await open({
			flow: CLAIM_V8,
			humanCheck: "always",
			kind: "gates",
			settings: { delivery: "pr", autoApprove: "when-green" },
		});
		await finish(x, {
			progress: NEEDS("deploy by hand"),
			verdict: reportOf(["passed", "passed"], { gate: true }),
		});

		expect(x.w.stageOf(x.key)).toBe("review");
		expect(x.w.dataOf(x.key).judgedDone).toBeDefined();
		expect(x.w.execCalls.some((call) => call.args[0] === "push")).toBe(false);
	});

	it("gated, delivery merge: a clean done is merged as if the person had approved", async () => {
		const x = await open({ flow: CLAIM_V8, humanCheck: "gated" });
		await finish(x, {});

		expect(x.w.stageOf(x.key)).toBe("done");
		expect(completed(x)).toEqual([COMPLETED]);
		expect(x.w.dataOf(x.key).mergedSha).toBeTruthy();
	});

	it("gated, delivery pr: a clean done opens the pull request and waits there for the merge", async () => {
		const x = await open({
			flow: CLAIM_V8,
			humanCheck: "gated",
			settings: { delivery: "pr" },
		});
		await finish(x, {});

		expect(x.w.stageOf(x.key)).toBe("pr_open");
		expect(completed(x)).toEqual([COMPLETED]);
		expect(x.w.dataOf(x.key).prUrl).toBeTruthy();
	});

	it("gated: the evaluator's gate goes to review and nothing is merged or pushed", async () => {
		const x = await open({
			flow: CLAIM_V8,
			humanCheck: "gated",
			kind: "gates",
			settings: { delivery: "pr" },
		});
		await finish(x, {
			progress: NEEDS("deploy by hand"),
			verdict: reportOf(["passed", "passed"], { gate: true }),
		});

		expect(x.w.stageOf(x.key)).toBe("review");
		expect(completed(x)).toEqual([]);
		expect(x.w.execCalls.some((call) => call.args[0] === "push")).toBe(false);
	});

	it("gated: a prepared gated action stops a task whose evaluator said only done", async () => {
		const x = await open({
			flow: CLAIM_V8,
			humanCheck: "gated",
			kind: "gates",
		});
		await finish(x, { progress: NEEDS("send it") });

		expect(x.w.stageOf(x.key)).toBe("review");
		expect(x.w.dataOf(x.key).mergedSha).toBeUndefined();
	});

	it("gated: a task without a contract takes the old route through the approval gate to review", async () => {
		const x = await open({ flow: CLAIM_V8, humanCheck: "gated", kind: "none" });
		await finish(x, { verdict: null });

		expect(x.w.stageOf(x.key)).toBe("review");
		expect(completed(x)).toEqual([]);
	});
});

// ---- 3. the invariant ----------------------------------------------------------------------------

const FLOWS = [
	{ name: "ops.v4", file: "ops.v4.flow.json" },
	{ name: "claude-sol.v8", file: "claude-sol.v8.flow.json" },
] as const;
const PROGRESS = {
	missing: null,
	clean: NEEDS("none"),
	prepared: NEEDS("deploy to production by hand"),
} as const;

type Case = {
	flow: (typeof FLOWS)[number];
	mode: "always" | "gated";
	kind: Kind;
	progress: keyof typeof PROGRESS;
	gate: boolean;
	verdict: "done" | "continue";
};

const cases = (): Case[] =>
	FLOWS.flatMap((flow) =>
		(["always", "gated"] as const).flatMap((mode) =>
			(["gates", "no gates", "owner", "none"] as const).flatMap((kind) =>
				(Object.keys(PROGRESS) as (keyof typeof PROGRESS)[]).flatMap(
					(progress) =>
						[false, true].flatMap((gate) =>
							(["done", "continue"] as const).map((verdict) => ({
								flow,
								mode,
								kind,
								progress,
								gate,
								verdict,
							})),
						),
				),
			),
		),
	);

// What must hold, written from the rule and not from the code: a task completes by itself only in gated mode, with
// a contract, a done verdict and no gate of any kind.
const mustStop = (c: Case) =>
	c.kind === "none" ||
	c.verdict !== "done" ||
	c.gate ||
	c.kind === "owner" ||
	c.progress === "prepared" ||
	(c.kind === "gates" && c.progress === "missing");

describe("3. a task with a gate never completes by itself", () => {
	it("over every combination of mode, contract, report, verdict and gate: it goes to the flow's `auto` stage exactly when nothing stops it", async () => {
		const seen = { auto: 0, stopped: 0 };

		for (const c of cases()) {
			single = await evalWorld({
				contract: false,
				progress: PROGRESS[c.progress],
			});
			single.store.updateSettings(single.project.id, { humanCheck: c.mode });

			const draft = contractFor(c.kind);

			if (draft) {
				expect(saveDraft(single.store, single.task.id, draft).ok).toBe(true);
			}

			await startBuild(single);

			const params = flowSpec(c.flow.file).effects.evaluate?.params ?? {};
			const auto = String(params.auto);
			const verdict =
				c.verdict === "done"
					? report(c.kind, { gate: c.gate })
					: reportOf(["passed", "failed"], {
							verdict: "continue",
							next: "c2: finish it",
							gate: c.gate,
						});
			const { result } = await evaluate(single, [{ calls: [verdict] }], {
				...PARAMS,
				...params,
			});
			const label = JSON.stringify({ ...c, flow: c.flow.name });

			if (c.mode === "gated" && !mustStop(c)) {
				expect(result.goto, label).toBe(auto);
				seen.auto += 1;
			} else {
				expect(result.goto, label).not.toBe(auto);
				seen.stopped += 1;
			}

			single.reset();
			single = undefined;
		}

		// Both sides of the rule were exercised.
		expect(seen.auto).toBeGreaterThan(0);
		expect(seen.stopped).toBeGreaterThan(seen.auto);
	});

	it("a contract with a gate whose action the builder prepared always stops, in every mode and for every report of the evaluator", async () => {
		for (const mode of ["always", "gated"] as const) {
			for (const gate of [false, true]) {
				for (const flow of FLOWS) {
					single = await evalWorld({
						contract: false,
						progress: PROGRESS.prepared,
					});
					single.store.updateSettings(single.project.id, { humanCheck: mode });
					saveDraft(single.store, single.task.id, draftOf());
					await startBuild(single);

					const params = flowSpec(flow.file).effects.evaluate?.params ?? {};
					const { result } = await evaluate(
						single,
						[{ calls: [reportOf(["passed", "passed"], { gate })] }],
						{ ...PARAMS, ...params },
					);

					expect(result.goto, `${flow.name} ${mode} gate=${gate}`).not.toBe(
						params.auto,
					);

					single.reset();
					single = undefined;
				}
			}
		}
	});
});
