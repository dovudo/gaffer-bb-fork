import { describe, expect, it } from "vitest";
import { ChecksState } from "./checks-state.js";
import { checksOf, statusOf, statusView } from "./status.js";

// The shape `gh pr view --json number,url,state,isDraft,mergeable,statusCheckRollup` returns (read from a real
// repository, trimmed).
const real = {
	number: 638,
	url: "https://github.com/acme/demo/pull/638",
	state: "OPEN",
	isDraft: true,
	mergeable: "MERGEABLE",
	statusCheckRollup: [
		{
			__typename: "CheckRun",
			name: "Validate application",
			status: "COMPLETED",
			conclusion: "SUCCESS",
			workflowName: "w",
		},
		{
			__typename: "CheckRun",
			name: "Deploy Convex",
			status: "COMPLETED",
			conclusion: "SKIPPED",
		},
	],
};

describe("a pull request's status", () => {
	it("reads gh's answer", () => {
		expect(statusOf(statusView.parse(real))).toEqual({
			number: 638,
			url: real.url,
			state: "OPEN",
			draft: true,
			mergeable: "MERGEABLE",
			checks: ChecksState.Passing,
			failing: [],
			mergeSha: null,
		});
	});

	it.each([
		["none reported", [], ChecksState.None, []],
		[
			"one still running",
			[
				{ name: "a", status: "IN_PROGRESS", conclusion: "" },
				{ name: "b", status: "COMPLETED", conclusion: "SUCCESS" },
			],
			ChecksState.Pending,
			[],
		],
		[
			"a queued check",
			[{ name: "a", status: "QUEUED", conclusion: null }],
			ChecksState.Pending,
			[],
		],
		[
			"a failure wins over a running one",
			[
				{ name: "a", status: "IN_PROGRESS" },
				{ name: "b", status: "COMPLETED", conclusion: "FAILURE" },
			],
			ChecksState.Failing,
			["b"],
		],
		[
			"a timed out check",
			[{ name: "a", status: "COMPLETED", conclusion: "TIMED_OUT" }],
			ChecksState.Failing,
			["a"],
		],
		[
			"a status context in error",
			[{ context: "ci/legacy", state: "ERROR" }],
			ChecksState.Failing,
			["ci/legacy"],
		],
		[
			"a pending status context",
			[{ context: "ci/legacy", state: "PENDING" }],
			ChecksState.Pending,
			[],
		],
		[
			"a passed status context",
			[{ context: "ci/legacy", state: "SUCCESS" }],
			ChecksState.Passing,
			[],
		],
	])("%s", (_name, items, checks, failing) => {
		expect(checksOf(items)).toEqual({ checks, failing });
	});
});
