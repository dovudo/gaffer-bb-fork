import { readFileSync } from "node:fs";
import { z } from "zod";
import {
	type HttpAnswer,
	ISSUES_BY_ID,
	type LinearHttp,
	OPEN_ISSUES,
} from "../../src/sync/index.js";
import { type IssueNode, openPage } from "../../src/sync/linear/schema.js";

// The fixture (test/fixtures/linear-open-issues.json) is a real answer of the open-issues query, sanitized:
// neutral titles and descriptions, renumbered identifiers, made-up ids and urls, no key.
const fixture = () =>
	z
		.object({ data: openPage })
		.parse(
			JSON.parse(
				readFileSync(
					new URL("../fixtures/linear-open-issues.json", import.meta.url),
					"utf8",
				),
			),
		);

export type { IssueNode };

export const fixtureIssues = (): IssueNode[] => fixture().data.issues.nodes;

const CLOSED = new Set(["completed", "canceled"]);
const requestBody = z.object({
	query: z.string(),
	variables: z.record(z.string(), z.unknown()),
});
const ok = (data: unknown): HttpAnswer => ({
	status: 200,
	text: JSON.stringify({ data }),
});

// Linear over HTTP as the client sees it: `issues` is every issue in the world (any state); the open query
// returns the open ones `pageSize` at a time, the by-id query any of them. `answer` replaces the next answers
// (a refusal, a rate limit); `throws` makes the next call reject. Every request is kept, with its key.
export const fakeLinear = (
	issues: IssueNode[] = fixtureIssues(),
	pageSize = 50,
) => {
	const requests: {
		query: string;
		variables: Record<string, unknown>;
		key: string;
	}[] = [];
	const world = {
		issues,
		answer: null as HttpAnswer | null,
		throws: null as Error | null,
	};

	const http: LinearHttp = async (request) => {
		const body = requestBody.parse(JSON.parse(request.body));

		requests.push({ ...body, key: request.key });

		if (world.throws) {
			throw world.throws;
		}

		if (world.answer) {
			return world.answer;
		}

		if (body.query === ISSUES_BY_ID) {
			const ids = new Set(z.array(z.string()).parse(body.variables.ids));

			return ok({
				issues: { nodes: world.issues.filter((issue) => ids.has(issue.id)) },
			});
		}

		if (body.query !== OPEN_ISSUES) {
			return {
				status: 400,
				text: JSON.stringify({ errors: [{ message: "unknown query" }] }),
			};
		}

		const open = world.issues.filter((issue) => !CLOSED.has(issue.state.type));
		const start = Number(body.variables.after ?? 0);
		const nodes = open.slice(start, start + pageSize);
		const next = start + pageSize;

		return ok({
			viewer: { id: "viewer-1", name: "Owner" },
			issues: {
				nodes,
				pageInfo: {
					hasNextPage: next < open.length,
					endCursor: next < open.length ? String(next) : null,
				},
			},
		});
	};

	return { http, world, requests };
};

export const TEST_KEY = "lin_api_test_not_a_real_key";
