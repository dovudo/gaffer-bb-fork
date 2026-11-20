import type { z } from "zod";
import type { LinearIssue, Outcome } from "../types.js";
import type { LinearHttp } from "./http.js";
import { issueOf } from "./issue.js";
import { post } from "./post.js";
import { ISSUES_BY_ID, MAX_PAGES, OPEN_ISSUES } from "./queries.js";
import { byIdPage, type IssueNode, openPage } from "./schema.js";

type OpenPage = Outcome<z.output<typeof openPage>>;

// Page after page of the open assigned issues, at most MAX_PAGES.
export const readOpen = async (
	http: LinearHttp,
	key: string,
): Promise<Outcome<{ viewer: string; issues: LinearIssue[] }>> => {
	const issues: LinearIssue[] = [];
	let after: string | null = null;
	let viewer = "";

	for (let page = 0; page < MAX_PAGES; page += 1) {
		const read: OpenPage = await post(
			http,
			key,
			OPEN_ISSUES,
			{ after },
			openPage,
		);

		if (!read.ok) {
			return read;
		}

		viewer = read.value.viewer.name;
		issues.push(...read.value.issues.nodes.map(issueOf));
		after = read.value.issues.pageInfo.endCursor;

		if (!read.value.issues.pageInfo.hasNextPage || after === null) {
			break;
		}
	}

	return { ok: true, value: { viewer, issues } };
};

export const readById = async (
	http: LinearHttp,
	key: string,
	ids: readonly string[],
): Promise<Outcome<IssueNode[]>> => {
	const read = await post(http, key, ISSUES_BY_ID, { ids }, byIdPage);

	return read.ok ? { ok: true, value: read.value.issues.nodes } : read;
};
