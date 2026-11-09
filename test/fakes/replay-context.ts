import type { Context } from "gaffer";
import { z } from "zod";
import type { BoardData } from "../../src/flow/index.js";
import { fakeContext } from "./context.js";
import {
	type Checkpoint,
	InterruptAt,
	type Replay,
	type StoredStep,
} from "./replay-types.js";

export const stopMessage = ({ at, name }: Checkpoint): string =>
	`replay stopped ${at} ${name}`;

const mismatch = (expected: string, got: string) =>
	new Error(`replay mismatch: expected ${expected}, got ${got}`);

// Like DBOS under the core: a step name may be used once per run of an effect (the core rejects a repeat);
// the Nth step replays stored[N] by position and rejects a name mismatch; later steps run under `<launch>:<name>` and are stored (as JSON), unless the next
// checkpoint stops the launch before or after the step's work.
export const replayContext = (
	data: BoardData,
	launch: string,
	checkpoints: Checkpoint[],
	stored: StoredStep[],
): Replay => {
	const names = checkpoints.map((checkpoint) => checkpoint.name);

	if (new Set(names).size !== names.length) {
		throw new Error(`duplicate checkpoint in ${names.join(", ")}`);
	}

	const pending = [...checkpoints];
	const kept = [...stored];
	const ran: string[] = [];
	const used = new Set<string>();
	let position = 0;

	const step: Context<BoardData>["step"] = async (name, work) => {
		if (used.has(name)) {
			throw new Error(`gaffer: step name "${name}" used twice in one effect`);
		}

		used.add(name);

		const at = position++;
		const previous = kept[at];

		if (previous) {
			if (previous.name !== name) {
				throw mismatch(previous.name, name);
			}

			return z.custom<Awaited<ReturnType<typeof work>>>().parse(previous.value);
		}

		const next = pending[0];

		if (
			next &&
			next.name !== name &&
			pending.some((later) => later.name === name)
		) {
			throw mismatch(next.name, name);
		}

		const key = `${launch}:${name}`;
		const stop = next?.name === name ? pending.shift() : undefined;

		if (stop?.at === InterruptAt.Before) {
			throw new Error(stopMessage(stop));
		}

		const value = await work(new AbortController().signal, key);

		ran.push(key);

		if (stop) {
			throw new Error(stopMessage(stop));
		}

		kept.push({ name, value: JSON.parse(JSON.stringify(value)) });

		return value;
	};

	return { context: { ...fakeContext(data), step }, ran, stored: kept };
};
