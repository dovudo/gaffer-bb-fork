import { readFileSync } from "node:fs";
import { vi } from "vitest";
import { draftOf } from "../../src/contract/fixtures.js";
import { saveDraft } from "../../src/contract/index.js";
import type { Clock } from "../../src/effects/ai-review-wait.js";
import { evaluateEffectWith } from "../../src/effects/evaluate.js";
import { evaluateParams } from "../../src/effects/params.js";
import { reportOf } from "../../src/evaluator/fixtures.js";
import { type Submitted, submitVerdict } from "../../src/evaluator/index.js";
import type { BoardData } from "../../src/flow/index.js";
import { type FlowSpec, parseFlowSpec } from "../../src/spec/index.js";
import { fakeContext } from "../fakes/context.js";
import { FAKE_SHA } from "../fakes/git.js";
import { createWorld, type World } from "./review-world.js";

// 2026-03-10 12:00 UTC: the time the evaluator's tool sees in these simulations.
export const NOW = Date.parse("2026-03-10T12:00:00Z");

// The real proposed flow, so the simulation also checks the file.
export const flowSpec = (name = "claude-sol.v8.flow.json"): FlowSpec => {
	const parsed = parseFlowSpec(
		JSON.parse(
			readFileSync(
				new URL(`../../flows-proposed/${name}`, import.meta.url),
				"utf8",
			),
		),
	);

	if (!("spec" in parsed)) {
		throw new Error(parsed.issues.join("; "));
	}

	return parsed.spec;
};

// What an evaluator thread does when the clock lets it run: calls the tool in order, then goes idle.
export type Script = {
	calls: unknown[];
	// Calls after the nudge, for an evaluator that stopped without a verdict.
	afterNudge?: unknown[];
	becomes?: string;
	// Other threads that call the tool while the evaluator works (the builder, an old evaluator).
	strays?: string[];
};

export type Seen = { threadId: string; result: Submitted };

const isEvaluator = (title: string) => title.startsWith("Evaluate ");

// Time that moves only when the effect sleeps; each sleep lets the next unhandled evaluator thread run its script.
export const evaluatorClock = (
	world: Pick<World, "infos" | "spawned" | "store" | "sent">,
	scripts: Script[],
	seen: Seen[] = [],
): Clock => {
	let time = 0;
	// Only the threads this effect run starts: an earlier round's evaluator is over.
	const first = world.spawned.length;
	const handled = new Map<string, number>();

	return {
		now: () => time,
		sleep: async (ms) => {
			time += ms;
			let index = 0;

			world.spawned.forEach((input, position) => {
				if (position < first || !isEvaluator(input.title)) {
					return;
				}

				const script = scripts[index] ?? { calls: [] };
				const threadId = `thread-${position + 1}`;
				const nudged = world.sent.filter((sent) => sent.threadId === threadId);
				const stage = nudged.length > 0 ? 2 : 1;

				index += 1;

				if ((handled.get(threadId) ?? 0) >= stage) {
					return;
				}

				handled.set(threadId, stage);

				for (const stray of stage === 1 ? (script.strays ?? []) : []) {
					seen.push({
						threadId: stray,
						result: submitVerdict(world.store, stray, reportOf(), NOW),
					});
				}

				for (const call of stage === 1
					? script.calls
					: (script.afterNudge ?? [])) {
					seen.push({
						threadId,
						result: submitVerdict(world.store, threadId, call, NOW),
					});
				}

				const info = world.infos.get(threadId);

				if (info) {
					info.status = script.becomes ?? "idle";
				}
			});
		},
	};
};

// What verify and the AI review leave on a task before it is evaluated, for the fake git's HEAD.
export const greenBefore = (): Partial<BoardData> => ({
	review: {
		reviewedSha: FAKE_SHA,
		commits: [],
		diffStat: "",
		verify: [{ name: "test", ok: true, output: "" }],
	},
	aiVerdict: { sha: FAKE_SHA, verdict: "passed" },
});

// The task gets the contract of the contract module's fixture (c1 inspect, c2 command, one gate).
export const giveContract = (
	world: Pick<World, "store" | "task">,
	change: (draft: ReturnType<typeof draftOf>) => unknown = (draft) => draft,
) => {
	const saved = saveDraft(world.store, world.task.id, change(draftOf()));

	if (!saved.ok) {
		throw new Error(saved.errors.join("; "));
	}
};

// A world on the proposed claude-sol.v8 flow with a contract, a build stage and PROGRESS.md in the worktree.
export const evalWorld = async (
	options: Parameters<typeof createWorld>[0] & {
		contract?: boolean;
		progress?: string | null;
	} = {},
) => {
	const {
		contract = true,
		progress = "Round 1: working on c1\n## Done\nwrote it",
		...rest
	} = options;
	const world = await createWorld({ spec: flowSpec(), ...rest });

	// The wall clock of the wait limits (ADR 0053) is the one the evaluator's tool sees.
	world.effectPorts.now = () => NOW;

	if (contract) {
		giveContract(world);
	}

	// The flow's checks and AI review ran green on the commit the evaluator judges, as they do before evaluating:
	// the check before Review (ADR 0083) then rests on the evaluator's own verdict.
	world.core.data = { ...world.core.data, ...greenBefore() };

	vi.mocked(world.git.exec).mockImplementation(async (file, args) =>
		file === "cat" && args[0] === "PROGRESS.md" && progress !== null
			? { ok: true, code: 0, stdout: progress, output: progress }
			: { ok: false, code: 1, stdout: "", output: "No such file" },
	);

	return world;
};

type Params = Record<string, unknown>;

export const PARAMS = {
	done: "approval",
	rework: "building",
	wait: "waiting",
	human: "review",
};

// Runs the evaluate effect once, applies its data change as the core does and reports where it went.
export const evaluate = async (
	world: World,
	scripts: Script[] = [],
	params: Params = {},
	seen: Seen[] = [],
	// The core counter of this evaluation (each evaluation of a task has its own).
	counter = 1,
) => {
	const effect = evaluateEffectWith(evaluatorClock(world, scripts, seen))(
		world.effectPorts,
		evaluateParams.parse({ ...PARAMS, ...params }),
	);
	const context = fakeContext(world.core.data);
	const result = await effect.run({
		...context,
		task: { ...context.task, stageName: "evaluating", counter },
	});

	if (result.data) {
		world.core.data = result.data(world.core.data);
	}

	return { result, data: world.core.data, context, seen };
};

// The build stage's effect as the board runs it on entering building: a fresh builder thread.
export const startBuild = async (world: World) => {
	world.core.effectName = "build";
	await world.settle();

	return world.core.data.threadId ?? "";
};

export const evaluatorComments = (world: Pick<World, "comments">) =>
	world.comments.filter((comment) => comment.author === "Evaluator");

// The `next` of a round that moves nothing must follow the TRIZ template (ADR 0062).
export const pivotNext = (id: string, principle = "inversion") =>
	`Different approach required: the previous approach did not move ${id}. Contradiction: more retries hide the failure but slow every run. Ideal final result: the failure reports itself without extra retries. Try: ${principle}, let the job report its own failure (${id})`;

// The Kepner-Tregoe analysis a report needs when it stops the task (ADR 0062).
export const stopAnalysis = () => ({
	what: { is: "c2 stays failed", isNot: "c1 passes" },
	where: { is: "the report job", isNot: "the scheduler config" },
	when: { is: "since round 1", isNot: "before the first build" },
	extent: { is: "1 of 2 criteria", isNot: "all of them" },
	cause: "the dry run needs a missing environment variable",
	test: "run npm run report -- --dry with the variable set",
});
