import { z } from "zod";
import type { LinearIssue } from "./types.js";

const stored = z.object({
	id: z.string(),
	identifier: z.string(),
	title: z.string(),
	description: z.string(),
	url: z.string(),
	priority: z.number(),
	stateName: z.string(),
	stateType: z.string(),
	teamKey: z.string(),
	projectName: z.string().nullable(),
	labels: z.array(z.string()),
	createdAt: z.number(),
	updatedAt: z.number(),
});

const json = (text: string): unknown => {
	try {
		return JSON.parse(text);
	} catch {
		return undefined;
	}
};

// The issue a sync row keeps (`sync_items.item`); undefined when the row is unreadable.
export const issueOfRow = (row: { item: string }): LinearIssue | undefined => {
	const parsed = stored.safeParse(json(row.item));

	return parsed.success ? parsed.data : undefined;
};

export const snapshotOf = (issue: LinearIssue) => ({
	remoteId: issue.id,
	url: issue.url,
	item: JSON.stringify(issue),
});
