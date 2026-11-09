import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BlockKind } from "../blocks/index.js";
import { KANBAN_SPEC, parseFlowSpec } from "../spec/index.js";
import { checkActionOf } from "./pr-watch-action.js";

const v5 = () => {
	const parsed = parseFlowSpec(
		JSON.parse(
			readFileSync(
				new URL(
					"../../flows-proposed/claude-sol.v5.flow.json",
					import.meta.url,
				),
				"utf8",
			),
		),
	);

	if ("issues" in parsed) {
		throw new Error(parsed.issues.join("; "));
	}

	return parsed.spec;
};

describe("checkActionOf", () => {
	it("finds the checkPr action of the stage that waits for a PR", () => {
		expect(checkActionOf(v5(), "pr_open")).toBe("checkPr");
	});

	it("is undefined for every other stage and for a flow without the block", () => {
		for (const stage of ["review", "building", "done", "needs_human", "nope"]) {
			expect(checkActionOf(v5(), stage)).toBeUndefined();
		}

		expect(checkActionOf(KANBAN_SPEC, "review")).toBeUndefined();
	});

	it("goes by the block, not by the names of the stage or the action", () => {
		const spec = v5();
		const renamed = {
			...spec,
			stages: {
				...spec.stages,
				waiting_for_github: { actions: ["recheck", "cancel"] },
			},
			effects: {
				...spec.effects,
				recheck: {
					block: BlockKind.CheckPr,
					params: { done: "done" },
					label: "Once more",
				},
			},
		};

		expect(checkActionOf(renamed, "waiting_for_github")).toBe("recheck");
	});
});
