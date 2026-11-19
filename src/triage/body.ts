import { z } from "zod";
import { validateBrief } from "../intake/index.js";
import { type ProposalBody, SourceKind } from "./types.js";

const envelope = z.object({
	summary: z.string(),
	plan: z.array(z.string()),
	brief: z.unknown(),
	stoppedAt: z.string(),
	evidence: z.string(),
	source: z.object({
		kind: z.enum(SourceKind),
		id: z.string(),
		updatedAt: z.number(),
		link: z.string(),
	}),
	taskKey: z.string(),
});

// A stored proposal body, checked again: null when it is not one (the proposal is then not shown).
export const readBody = (text: string): ProposalBody | null => {
	try {
		const parsed = envelope.safeParse(JSON.parse(text));
		const checked = parsed.success ? validateBrief(parsed.data.brief) : null;

		return parsed.success && checked?.ok
			? { ...parsed.data, brief: checked.value }
			: null;
	} catch {
		return null;
	}
};
