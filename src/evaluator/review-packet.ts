import { z } from "zod";

const note = (max: number) => z.string().trim().min(1).max(max);

// What a `done` report gives the owner's Review card (ADR 0084); all optional, an older report has none.
export const reviewPacket = z.object({
	howToCheck: z
		.array(
			z.strictObject({
				step: note(400).describe(
					"Where to go (a URL, a screen or a command; the test account or demo data when the contract, runbook or task names them) and what to do",
				),
				expected: note(300).describe("What the person must see"),
			}),
		)
		.min(2)
		.max(6)
		.nullable()
		.default(null)
		.describe(
			"For done: 2 to 6 steps a person who did not read the code follows to check the result by hand, in Russian",
		),
	unchecked: z
		.array(note(300))
		.max(6)
		.nullable()
		.default(null)
		.describe(
			"For done: what you could not check on the real system, in Russian; an empty list when you checked everything there",
		),
	risks: z
		.array(z.strictObject({ file: note(300), why: note(200) }))
		.max(3)
		.nullable()
		.default(null)
		.describe(
			"For done: up to 3 changed files where a mistake would hurt most, each with why, in Russian",
		),
});

export type ReviewPacket = z.infer<typeof reviewPacket>;
