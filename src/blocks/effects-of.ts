import type { Effect } from "gaffer";
import { z } from "zod";
import type { Ports } from "../effects/index.js";
import type { BoardData } from "../flow/index.js";
import { issueText } from "../settings/index.js";
import { catalogue } from "./catalogue.js";
import { blockRef, entries } from "./schema.js";

const effectOf = (ports: Ports, name: string, entry: unknown) => {
	const ref = blockRef.safeParse(entry);

	if (!ref.success) {
		throw new Error(`effect ${name}: ${issueText(ref.error)}`);
	}

	const { block, params } = ref.data;

	try {
		return catalogue[block].create(ports, params);
	} catch (error) {
		if (error instanceof z.ZodError) {
			throw new Error(`effect ${name}: block ${block}: ${issueText(error)}`);
		}

		throw error;
	}
};

// Builds one effect per composition entry and throws the first problem as
// `composition: <issue>`, `effect <name>: <issue>` or `effect <name>: block <kind>: <issue>`,
// where <issue> is issueText (settings) of the first zod issue.
// Any effect name passes: it neither checks that every effect is present nor rejects
// names the flow does not use; the flow spec does both.
export const effectsOf = (
	ports: Ports,
	input: unknown,
): Record<string, Effect<BoardData>> => {
	const parsed = entries.safeParse(input);

	if (!parsed.success) {
		throw new Error(`composition: ${issueText(parsed.error)}`);
	}

	const effects: Record<string, Effect<BoardData>> = {};

	for (const [name, entry] of Object.entries(parsed.data)) {
		effects[name] = effectOf(ports, name, entry);
	}

	return effects;
};
