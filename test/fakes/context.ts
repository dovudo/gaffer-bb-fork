import type { Context } from "gaffer";
import { z } from "zod";
import type { BoardData } from "../../src/flow/index.js";

// Step results kept by name across the runs of one launch, as the core keeps them in its database.
type Done = Map<string, unknown>;

// What one run of an effect gets: the context, and `rerun` for the same launch started again after a crash.
export type FakeContext = Context<BoardData> & { rerun: () => FakeContext };

// The core stores a step result as JSON: undefined, a Map or a Date do not survive the trip.
const viaJson = <Result>(value: Result): Result =>
	value === undefined ? value : JSON.parse(JSON.stringify(value));

// A context for running one effect, as strict as the core: a step name may be used once per run (the core
// rejects a repeat), and a step result goes through JSON. A step that already ran in an earlier run of the
// same launch returns its stored result instead of running again: build that run with `rerun()`.
export const fakeContext = (
	data: BoardData,
	done: Done = new Map(),
): FakeContext => {
	const used = new Set<string>();

	return {
		task: {
			id: "core-1",
			flowName: "board",
			stageName: "todo",
			data,
			counter: 1,
			enteredAt: 0,
			effectName: null,
			effectState: null,
			createRequestId: null,
			lastRequestId: null,
			lastRequestCounter: null,
			lastError: null,
		},
		step: async (name, work) => {
			if (used.has(name)) {
				throw new Error(`gaffer: step name "${name}" used twice in one effect`);
			}

			used.add(name);

			if (done.has(name)) {
				return z
					.custom<Awaited<ReturnType<typeof work>>>()
					.parse(done.get(name));
			}

			const result = viaJson(await work(new AbortController().signal, name));

			done.set(name, result);

			return result;
		},
		rerun: () => fakeContext(data, done),
	};
};
