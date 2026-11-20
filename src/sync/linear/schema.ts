import { z } from "zod";

const issueNode = z.object({
	id: z.string(),
	identifier: z.string(),
	title: z.string(),
	description: z.string().nullable(),
	url: z.string(),
	priority: z.number(),
	createdAt: z.string(),
	updatedAt: z.string(),
	state: z.object({ name: z.string(), type: z.string() }),
	team: z.object({ key: z.string() }),
	project: z.object({ name: z.string() }).nullable(),
	labels: z.object({ nodes: z.array(z.object({ name: z.string() })) }),
});

export type IssueNode = z.infer<typeof issueNode>;

export const openPage = z.object({
	viewer: z.object({ id: z.string(), name: z.string() }),
	issues: z.object({
		nodes: z.array(issueNode),
		pageInfo: z.object({
			hasNextPage: z.boolean(),
			endCursor: z.string().nullable(),
		}),
	}),
});

export const byIdPage = z.object({
	issues: z.object({ nodes: z.array(issueNode) }),
});

// A GraphQL answer: data, errors or both.
export const envelope = z.object({
	data: z.unknown().optional(),
	errors: z
		.array(
			z.object({
				message: z.string(),
				extensions: z.object({ code: z.string().optional() }).optional(),
			}),
		)
		.optional(),
});
