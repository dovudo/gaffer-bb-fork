import { ask, type ModelChoice, stageOf } from "../import/index.js";
import type { TriagePorts } from "./ports.js";
import { triagePrompt } from "./prompts.js";
import { parseTriage } from "./schemas.js";
import { BATCH, type Source, type TriageItem } from "./types.js";

export type Batch =
	| { ok: true; items: TriageItem[] }
	| { ok: false; error: string; refs: string[] };

// One cheap-model thread for a batch; an answer that does not cover the batch is an error for that batch only.
export const triageBatch = async (
	ports: TriagePorts,
	model: ModelChoice,
	sources: readonly Source[],
): Promise<Batch> => {
	const refs = sources.map((source) => source.ref);
	const stage = stageOf(model, sources.length);
	const answered = await ask(
		ports,
		stage,
		`Gaffer · triage: checking ${sources.length}`,
		triagePrompt(sources),
		async () => {},
	);

	if ("error" in answered) {
		return { ok: false, error: `checking: ${answered.error}`, refs };
	}

	const parsed = parseTriage(answered.text, refs);

	return parsed.ok
		? { ok: true, items: parsed.value }
		: { ok: false, error: `checking: ${parsed.errors.join("; ")}`, refs };
};

export const batchesOf = (sources: readonly Source[]): Source[][] =>
	Array.from({ length: Math.ceil(sources.length / BATCH) }, (_, index) =>
		sources.slice(index * BATCH, (index + 1) * BATCH),
	);
