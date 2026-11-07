import type { Context } from "gaffer";
import { z } from "zod";
import type { BoardData } from "../../src/flow/index.js";

type Done = Map<string, unknown>;

// Like the core: a step that already ran returns its stored result instead of running again.
const remember = async <Result>(
	done: Done,
	name: string,
	work: (signal: AbortSignal, name: string) => Promise<Result>,
): Promise<Result> => {
	if (done.has(name)) {
		return z.custom<Result>().parse(done.get(name));
	}

	const result = await work(new AbortController().signal, name);

	done.set(name, result);

	return result;
};

// A context for running one effect: the task and a step that remembers results by name.
// Use the same context twice to replay an effect.
export const fakeContext = (data: BoardData): Context<BoardData> => {
	const done: Done = new Map();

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
		step: (name, work) => remember(done, name, work),
	};
};
