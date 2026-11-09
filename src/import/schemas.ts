import { z } from "zod";
import { Decision, FlowKind, Unfinished, WorkType } from "./types.js";

const line = z.string().trim().min(1).max(400);

// Stage B (cheap model): one verdict per candidate.
export const triageItem = z.strictObject({
	id: z.string().min(1),
	незавершено: z.enum(Unfinished),
	состояние: line,
	тип: z.enum(WorkType),
	проектная_подсказка: z.string().trim().max(120),
	уверенность: z.number().min(0).max(1),
});

export const triageReply = z.strictObject({ items: z.array(triageItem) });

// Stage C (strong model): one proposal per candidate it was given.
export const proposalItem = z.strictObject({
	id: z.string().min(1),
	решение: z.enum(Decision),
	проект: z.string().trim().max(20).nullable(),
	заголовок: z.string().trim().min(1).max(200),
	описание: z.string().trim().min(1).max(6000),
	поток: z.enum(FlowKind),
});

export const proposalReply = z.strictObject({
	proposals: z.array(proposalItem),
});

export type TriageItem = z.infer<typeof triageItem>;
export type ProposalItem = z.infer<typeof proposalItem>;

export type Parsed<Value> =
	| { ok: true; value: Value }
	| { ok: false; error: string };

// The JSON object of a reply: the last ```json fence, else the text from its first `{` to its last `}`.
export const jsonOf = (text: string): unknown => {
	const fences = [...text.matchAll(/```(?:json)?\s*\n([\s\S]*?)```/g)];
	const fenced = fences.at(-1)?.[1];
	const body =
		fenced ?? text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);

	return JSON.parse(body);
};

const issueText = (error: z.ZodError) =>
	error.issues
		.slice(0, 3)
		.map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
		.join("; ");

// Every expected id exactly once, nothing else.
const sameIds = (
	got: readonly { id: string }[],
	expected: readonly string[],
) => {
	const ids = got.map((item) => item.id);
	const unknown = ids.filter((id) => !expected.includes(id));
	const missing = expected.filter((id) => !ids.includes(id));
	const twice = ids.filter((id, index) => ids.indexOf(id) !== index);

	if (unknown.length + missing.length + twice.length === 0) {
		return null;
	}

	return [
		unknown.length ? `unknown ids ${unknown.join(", ")}` : "",
		missing.length ? `missing ids ${missing.join(", ")}` : "",
		twice.length ? `repeated ids ${twice.join(", ")}` : "",
	]
		.filter(Boolean)
		.join("; ");
};

const parseWith = <Value extends Record<string, unknown>>(
	text: string | null,
	schema: z.ZodType<Value>,
	listOf: (value: Value) => readonly { id: string }[],
	expected: readonly string[],
): Parsed<Value> => {
	if (!text?.trim()) {
		return { ok: false, error: "the analyst gave no answer" };
	}

	let raw: unknown;

	try {
		raw = jsonOf(text);
	} catch {
		return { ok: false, error: "the answer holds no JSON object" };
	}

	const parsed = schema.safeParse(raw);

	if (!parsed.success) {
		return {
			ok: false,
			error: `the answer does not match the schema: ${issueText(parsed.error)}`,
		};
	}

	const ids = sameIds(listOf(parsed.data), expected);

	return ids === null
		? { ok: true, value: parsed.data }
		: { ok: false, error: `the answer does not cover the candidates: ${ids}` };
};

export const parseTriage = (text: string | null, expected: readonly string[]) =>
	parseWith(text, triageReply, (value) => value.items, expected);

export const parseProposals = (
	text: string | null,
	expected: readonly string[],
) => parseWith(text, proposalReply, (value) => value.proposals, expected);

// Only "да" and "неясно" go on to the strong model.
export const needsAnalysis = (items: readonly TriageItem[]) =>
	items.filter((item) => item.незавершено !== Unfinished.No);
