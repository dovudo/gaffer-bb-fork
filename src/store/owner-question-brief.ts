import { z } from "zod";

// An option the asker offers the owner, with what happens when it is chosen (ADR 0068).
export type QuestionChoice = { label: string; consequence: string };

// What came with a question besides its text. `recommended` is a 0-based index into `options`.
export type QuestionBrief = {
	context: string | null;
	options: QuestionChoice[];
	recommended: number | null;
	why: string | null;
};

export const BRIEF_COLUMNS = "context, options, recommended, why";

const choices = z.array(
	z.object({ label: z.string().min(1), consequence: z.string() }),
);

export const briefColumns = z.object({
	context: z.string().nullable(),
	options: z.string().nullable(),
	recommended: z.number().int().nullable(),
	why: z.string().nullable(),
});

const parseChoices = (text: string | null): QuestionChoice[] => {
	if (text === null) {
		return [];
	}

	try {
		const parsed = choices.safeParse(JSON.parse(text));

		return parsed.success ? parsed.data : [];
	} catch {
		return [];
	}
};

// The row's brief, or nothing for a question asked without one (and for every row older than migration 24).
export const briefOf = (
	row: z.infer<typeof briefColumns>,
): { brief?: QuestionBrief } => {
	const options = parseChoices(row.options);
	const recommended =
		row.recommended !== null && row.recommended < options.length
			? row.recommended
			: null;

	if (row.context === null && options.length === 0) {
		return {};
	}

	return {
		brief: { context: row.context, options, recommended, why: row.why },
	};
};

// The four column values to insert; all null without a brief.
export const briefValues = (brief: QuestionBrief | undefined) => [
	brief?.context ?? null,
	brief && brief.options.length > 0 ? JSON.stringify(brief.options) : null,
	brief?.recommended ?? null,
	brief?.why ?? null,
];
