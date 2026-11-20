import type { LinearIssue, Outcome } from "../types.js";
import { NO_KEY } from "./failure.js";
import type { LinearHttp } from "./http.js";
import { issueOf } from "./issue.js";
import type { KeySource } from "./key.js";
import { PAGE_SIZE } from "./queries.js";
import { readById, readOpen } from "./read.js";

// The port the sync uses (ADR 0073); read only. Writing back (a comment or a state change when the Gaffer task
// is done) would be `comment(issueId, body)` here, behind a plugin setting that is off: not built in this step.
export type LinearPort = {
	// The viewer and their open assigned issues, every page up to MAX_PAGES.
	openIssues: () => Promise<Outcome<{ viewer: string; issues: LinearIssue[] }>>;
	// Issues by Linear's own ids, any state.
	issuesById: (ids: readonly string[]) => Promise<Outcome<LinearIssue[]>>;
};

export const linearClient = (http: LinearHttp, key: KeySource): LinearPort => {
	const withKey = async <Value>(
		call: (value: string) => Promise<Outcome<Value>>,
	): Promise<Outcome<Value>> => {
		const value = await key();

		return value ? call(value) : { ok: false, failure: NO_KEY };
	};

	return {
		openIssues: () => withKey((value) => readOpen(http, value)),
		issuesById: (ids) =>
			withKey(async (value) => {
				const issues: LinearIssue[] = [];

				for (let start = 0; start < ids.length; start += PAGE_SIZE) {
					const page = await readById(
						http,
						value,
						ids.slice(start, start + PAGE_SIZE),
					);

					if (!page.ok) {
						return page;
					}

					issues.push(...page.value.map(issueOf));
				}

				return { ok: true, value: issues };
			}),
	};
};
