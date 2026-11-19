import { ask, type ModelChoice, stageOf, tail } from "../import/index.js";
import type { TriagePorts } from "./ports.js";
import {
	EXTENDED_CHARS,
	type ProjectChoice,
	proposalPrompt,
} from "./prompts.js";
import { type ProposalAnswer, parseProposal } from "./schemas.js";
import type { Source, TriageItem } from "./types.js";

export type Proposed =
	| { ok: true; answer: ProposalAnswer }
	| { ok: false; error: string };

// One strong-model thread per source. A refused proposal is sent back once with its problems listed, as the
// interview's tool does; a second refusal is an error and nothing is saved.
export const proposeFor = async (
	ports: TriagePorts,
	model: ModelChoice,
	source: Source,
	triage: TriageItem,
	choices: readonly ProjectChoice[],
): Promise<Proposed> => {
	const output = await ports.output(source.threadId).catch(() => null);
	const context = tail(output ?? source.tail, EXTENDED_CHARS);
	let problems: string[] = [];

	for (let attempt = 0; attempt < 2; attempt += 1) {
		const answered = await ask(
			ports,
			stageOf(model, 1),
			`Gaffer · triage: proposal for ${source.ref}`,
			proposalPrompt({ source, triage, context, choices, problems }),
			async () => {},
		);

		if ("error" in answered) {
			return { ok: false, error: `${source.ref}: ${answered.error}` };
		}

		const parsed = parseProposal(answered.text, source.ref);

		if (parsed.ok) {
			return { ok: true, answer: parsed.value };
		}

		problems = parsed.errors;
	}

	return {
		ok: false,
		error: `${source.ref}: the proposal was refused twice: ${problems.slice(0, 4).join("; ")}`,
	};
};
