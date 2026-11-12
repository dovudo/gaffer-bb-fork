import { z } from "zod";
import { type Brief, BriefSize, validateBrief } from "../intake/index.js";
import { Verdict } from "./types.js";

const line = z.string().trim().min(1).max(600);

export const triageItem = z.strictObject({
	ref: z.string().min(1),
	verdict: z.enum(Verdict),
	stoppedAt: line,
	evidence: z.string().trim().max(800),
});

const triageReply = z.strictObject({ items: z.array(triageItem) });

const proposalReply = z.strictObject({
	ref: z.string().min(1),
	summary: z.string().trim().min(1).max(2000),
	plan: z
		.array(z.string().trim().min(1).max(600))
		.min(3, { message: "give 3 to 7 plan steps" })
		.max(7, { message: "give 3 to 7 plan steps" }),
	// For an outside thread that several Gaffer projects fit: the prefix of the pick.
	project: z.string().trim().max(20).nullable(),
	brief: z.unknown(),
});

export type Parsed<Value> =
	| { ok: true; value: Value }
	| { ok: false; errors: string[] };

// The JSON object of a reply: the last ```json fence, else the text from its first `{` to its last `}`.
export const jsonOf = (text: string): unknown => {
	const fences = [...text.matchAll(/```(?:json)?\s*\n([\s\S]*?)```/g)];
	const fenced = fences.at(-1)?.[1];

	return JSON.parse(
		fenced ?? text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1),
	);
};

const raw = (text: string | null): Parsed<unknown> => {
	if (!text?.trim()) {
		return { ok: false, errors: ["the analyst gave no answer"] };
	}

	try {
		return { ok: true, value: jsonOf(text) };
	} catch {
		return { ok: false, errors: ["the answer holds no JSON object"] };
	}
};

const issues = (error: z.ZodError) =>
	error.issues.map(
		(issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`,
	);

// Every expected ref exactly once, nothing else.
export const parseTriage = (
	text: string | null,
	expected: readonly string[],
): Parsed<z.infer<typeof triageItem>[]> => {
	const body = raw(text);

	if (!body.ok) {
		return body;
	}

	const parsed = triageReply.safeParse(body.value);

	if (!parsed.success) {
		return { ok: false, errors: issues(parsed.error).slice(0, 3) };
	}

	const refs = parsed.data.items.map((item) => item.ref);
	const wrong = [
		...refs
			.filter((ref) => !expected.includes(ref))
			.map((ref) => `unknown ref ${ref}`),
		...expected
			.filter((ref) => !refs.includes(ref))
			.map((ref) => `missing ref ${ref}`),
		...refs
			.filter((ref, index) => refs.indexOf(ref) !== index)
			.map((ref) => `repeated ref ${ref}`),
	];

	return wrong.length === 0
		? { ok: true, value: parsed.data.items }
		: { ok: false, errors: wrong };
};

export type ProposalAnswer = {
	summary: string;
	plan: string[];
	project: string | null;
	brief: Brief;
};

// One proposal: the envelope, then the brief through the intake's own validateBrief (all its problems at once).
export const parseProposal = (
	text: string | null,
	expectedRef: string,
): Parsed<ProposalAnswer> => {
	const body = raw(text);

	if (!body.ok) {
		return body;
	}

	const parsed = proposalReply.safeParse(body.value);

	if (!parsed.success) {
		return { ok: false, errors: issues(parsed.error) };
	}

	if (parsed.data.ref !== expectedRef) {
		return { ok: false, errors: [`ref must be ${expectedRef}`] };
	}

	const input =
		typeof parsed.data.brief === "object" && parsed.data.brief !== null
			? { size: BriefSize.Task, questionsAsked: 0, ...parsed.data.brief }
			: parsed.data.brief;
	const checked = validateBrief(input);

	return checked.ok
		? {
				ok: true,
				value: {
					summary: parsed.data.summary,
					plan: parsed.data.plan,
					project: parsed.data.project,
					brief: checked.value,
				},
			}
		: { ok: false, errors: checked.errors };
};
