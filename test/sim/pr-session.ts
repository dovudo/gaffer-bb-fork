import { readFileSync } from "node:fs";
import type { Context, Effect } from "gaffer";
import { effectsOf } from "../../src/blocks/index.js";
import type { BoardData } from "../../src/flow/index.js";
import { compositionOf, parseFlowSpec } from "../../src/spec/index.js";
import { serialized } from "../../src/versions/serialize.js";
import { type FakeContext, fakeContext } from "../fakes/context.js";
import type { World } from "./pr-world.js";

export const V4 = new URL(
	"../../flows-proposed/claude-sol.v4.flow.json",
	import.meta.url,
);

// A run of one effect that can be repeated with its finished steps kept, as the core replays it.
type Run = {
	effect: string;
	context: Context<BoardData>;
	inner: FakeContext;
	steps: string[];
};

export class Crash extends Error {}

// The core's job for the sim: stages from the proposed flow, an effect started on entering a stage,
// actions checked against the stage, one call at a time, data patches and gotos applied. Effects it
// cannot run (the agent, the AI reviewer) are replaced by `stubs`.
export const createSession = (
	world: World,
	stubs: Record<string, Effect<BoardData>> = {},
) => {
	const parsed = parseFlowSpec(JSON.parse(readFileSync(V4, "utf8")));

	if ("issues" in parsed) {
		throw new Error(parsed.issues.join("; "));
	}

	const { spec } = parsed;
	const effects = { ...effectsOf(world.ports, compositionOf(spec)), ...stubs };
	const serialize = serialized();
	const state = {
		stage: "review",
		data: world.dataOf(),
		trail: [] as string[],
		pending: null as Run | null,
		crashAfter: null as string | null,
	};

	const runOf = (
		effect: string,
		context = fakeContext(state.data),
		steps: string[] = [],
	): Run => {
		const step: Context<BoardData>["step"] = async (name, work) => {
			const known = steps.includes(name);
			steps.push(name);

			if (state.crashAfter === name && !known) {
				state.crashAfter = null;
				// The side effect happens and the result is lost: the process died before the core stored it.
				await work(new AbortController().signal, name);
				throw new Crash(`crash after step ${name}`);
			}

			return context.step(name, work);
		};

		return { effect, context: { ...context, step }, inner: context, steps };
	};

	const settle = async (run: Run) => {
		const found = effects[run.effect];

		if (!found) {
			throw new Error(`no effect ${run.effect}`);
		}

		state.pending = run;
		const result = await found.run(run.context);
		state.pending = null;

		if (result.data) {
			state.data = result.data(state.data);
		}

		if (result.goto) {
			await enter(result.goto);
		}
	};

	const enter = async (stage: string) => {
		state.stage = stage;
		state.trail.push(stage);
		const onEnter = spec.stages[stage]?.onEnter;

		if (onEnter) {
			await settle(runOf(onEnter));
		}
	};

	return {
		spec,
		state,
		enter,
		// The stage and data the task is in, without running anything.
		put: (stage: string, data: BoardData = state.data) => {
			state.stage = stage;
			state.data = data;
			state.trail = [stage];
		},
		// An action as a person starts it: refused when the stage does not list it.
		act: (action: string) =>
			serialize("project", async () => {
				if (!spec.stages[state.stage]?.actions.includes(action)) {
					return {
						ok: false as const,
						reason: `not allowed in ${state.stage}`,
					};
				}

				await settle(runOf(action));

				return { ok: true as const };
			}),
		// Runs the interrupted effect again with the steps it had finished.
		replay: async () => {
			if (!state.pending) {
				throw new Error("nothing to replay");
			}

			const { effect, inner, steps } = state.pending;
			await settle(runOf(effect, inner.rerun(), steps));
		},
		crashAfterStep: (name: string) => {
			state.crashAfter = name;
		},
	};
};

export type Session = ReturnType<typeof createSession>;
