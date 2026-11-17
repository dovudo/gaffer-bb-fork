import { z } from "zod";

const note = (max: number) => z.string().trim().min(1).max(max);

// What an `owner` verdict gives for the owner's decision card (ADR 0068); all optional, an old report has none.
export const ownerBrief = z.object({
	context: note(400)
		.nullable()
		.default(null)
		.describe(
			"For owner: what happened that raises the question, at most two sentences, in Russian",
		),
	options: z
		.array(z.strictObject({ label: note(120), consequence: note(300) }))
		.max(3)
		.nullable()
		.default(null)
		.describe(
			"For owner: 2 or 3 options in Russian, each a short label and what happens if the owner chooses it; take them from the builder's `Needs owner` when it lists some",
		),
	recommended: z
		.number()
		.int()
		.min(1)
		.max(3)
		.nullable()
		.default(null)
		.describe("For owner: the number (1-based) of the option you recommend"),
	why: note(300)
		.nullable()
		.default(null)
		.describe("For owner: why you recommend that option, one short sentence"),
});

// The problems of an owner verdict's options: none or 2-3, a recommendation that names one of them.
export const ownerBriefProblems = (report: z.infer<typeof ownerBrief>) => {
	const count = report.options?.length ?? 0;

	return [
		...(count === 1 ? ["owner options: give 2 or 3 options, or none"] : []),
		...(report.recommended !== null && report.recommended > count
			? [`owner recommended must name one of the ${count} options`]
			: []),
	];
};
