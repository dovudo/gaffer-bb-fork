import { describe, expect, it } from "vitest";
import { proposedFlows } from "../../test/fixtures/proposed-flows.js";
import { ColumnRole } from "./column-role.js";
import { columnRoleOf } from "./column-roles.js";
import { KANBAN_SPEC } from "./kanban.js";

const flows = proposedFlows();
const rolesOfFlow = (spec: typeof KANBAN_SPEC) =>
	Object.fromEntries(
		spec.columns.map((column) => [
			column.stage,
			columnRoleOf(spec, column.stage),
		]),
	);

describe("columnRoleOf", () => {
	it("reads the builtin kanban", () => {
		expect(rolesOfFlow(KANBAN_SPEC)).toEqual({
			backlog: ColumnRole.Backlog,
			todo: ColumnRole.Queue,
			claiming: ColumnRole.Machine,
			building: ColumnRole.Machine,
			verifying: ColumnRole.Checking,
			review: ColumnRole.Review,
			merging: ColumnRole.Pr,
			needs_human: ColumnRole.Attention,
			done: ColumnRole.TerminalDone,
			canceled: ColumnRole.TerminalCanceled,
		});
	});

	it("reads ops.v4: check is a review, needs_human calls for a person, waiting waits", () => {
		expect(rolesOfFlow(flows["ops.v4"] ?? KANBAN_SPEC)).toEqual({
			backlog: ColumnRole.Backlog,
			todo: ColumnRole.Queue,
			preparing: ColumnRole.Machine,
			working: ColumnRole.Machine,
			evaluating: ColumnRole.Checking,
			waiting: ColumnRole.Waiting,
			check: ColumnRole.Review,
			needs_human: ColumnRole.Attention,
			done: ColumnRole.TerminalDone,
			canceled: ColumnRole.TerminalCanceled,
		});
	});

	it("reads claude-sol.v8: plan_review and review are reviews, the pull request stages deliver, epic is a goal", () => {
		const roles = rolesOfFlow(flows["claude-sol.v8"] ?? KANBAN_SPEC);

		expect(roles.plan_review).toBe(ColumnRole.Review);
		expect(roles.review).toBe(ColumnRole.Review);
		expect(roles.needs_human).toBe(ColumnRole.Attention);
		expect(roles.epic).toBe(ColumnRole.Goal);
		expect(roles.waiting).toBe(ColumnRole.Waiting);
		expect(roles.claiming).toBe(ColumnRole.Machine);
		expect(roles.building).toBe(ColumnRole.Machine);
		expect(roles.planning).toBe(ColumnRole.Planning);
		expect(roles.verifying).toBe(ColumnRole.Checking);
		expect(roles.ai_review).toBe(ColumnRole.Checking);
		expect(roles.evaluating).toBe(ColumnRole.Checking);
		expect(roles.approval).toBe(ColumnRole.Checking);
		expect(roles.pr_opening).toBe(ColumnRole.Pr);
		expect(roles.pr_open).toBe(ColumnRole.Pr);
		expect(roles.merging).toBe(ColumnRole.Pr);
	});

	it("keeps a pull request stage the spec marks for a person under attention", () => {
		const v8 = flows["claude-sol.v8"] ?? KANBAN_SPEC;
		const marked = {
			...v8,
			stages: {
				...v8.stages,
				pr_open: { ...(v8.stages.pr_open ?? { actions: [] }), attention: true },
			},
		};

		expect(columnRoleOf(marked, "pr_open")).toBe(ColumnRole.Attention);
	});

	it("does not read a role from a stage name: a renamed stage keeps it", () => {
		const spec = {
			...KANBAN_SPEC,
			stages: {
				...KANBAN_SPEC.stages,
				signoff: KANBAN_SPEC.stages.review ?? { actions: [] },
			},
		};

		expect(columnRoleOf(spec, "signoff")).toBe(ColumnRole.Review);
		expect(columnRoleOf(spec, "unknown_stage")).toBe(ColumnRole.Machine);
	});
});
