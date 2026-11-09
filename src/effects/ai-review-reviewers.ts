import { pickModel } from "../import/models.js";
import type { Preset } from "../store/index.js";
import type { Ports } from "./ports.js";
import type { AiReviewParams } from "./types.js";

export type Reviewer = {
	provider: string;
	model: string;
	reasoning: AiReviewParams["reasoning"];
	permission: AiReviewParams["permission"];
};

// The primary reviewer and the fallback when the flow names no list.
export const DEFAULT_REVIEWERS = [
	{ provider: "codex", model: "gpt-6.1-sol" },
	{ provider: "claude-code", model: "claude-opus-5-5" },
] as const;

export const reviewerName = (reviewer: Pick<Reviewer, "provider" | "model">) =>
	`${reviewer.provider}/${reviewer.model}`;

// The candidates in order. `fallback: false` keeps only the first; the old `provider`/`model` params
// replace the default primary.
export const reviewersOf = (params: AiReviewParams): Reviewer[] => {
	const [primary, backup] = DEFAULT_REVIEWERS;
	const listed: {
		provider: string;
		model: string;
		reasoning?: Reviewer["reasoning"] | undefined;
		permission?: Reviewer["permission"] | undefined;
	}[] = params.reviewers ?? [
		{
			provider: params.provider ?? primary.provider,
			model: params.model ?? primary.model,
		},
		backup,
	];
	const used = params.fallback ? listed : listed.slice(0, 1);

	return used.map((entry) => ({
		provider: entry.provider,
		model: entry.model,
		reasoning: entry.reasoning ?? params.reasoning,
		permission: entry.permission ?? params.permission,
	}));
};

// The model that built the task: the preset of its build thread. Null when it cannot be told.
export const builderOf = (
	ports: Pick<Ports, "store">,
	threadId: string | undefined,
): Preset | null => {
	const link = threadId ? ports.store.getThread(threadId) : undefined;

	return (link && ports.store.getPreset(link.presetName)) ?? null;
};

export type Checked = { ok: true } | { skip: string };

// Whether this reviewer can run now: not the builder's own model (an independent review is the point), the
// provider on, and the model in bb's catalog (the same check as the import's model choice).
export const checkReviewer = async (
	ports: Pick<Ports, "agents">,
	reviewer: Reviewer,
	builder: Pick<Preset, "providerId" | "modelId"> | null,
): Promise<Checked> => {
	const name = reviewerName(reviewer);

	if (
		builder &&
		builder.providerId === reviewer.provider &&
		builder.modelId === reviewer.model
	) {
		return { skip: `${name}: совпадает с моделью сборщика, пропущен` };
	}

	const picked = await pickModel([reviewer], ports.agents.catalog);

	return picked.ok
		? { ok: true }
		: {
				skip: picked.error.replace(/^none of the models is available: /, ""),
			};
};
