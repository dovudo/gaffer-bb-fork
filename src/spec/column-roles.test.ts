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
			verifying: ColumnRole.Machine,
			review: ColumnRole.Attention,
			merging: ColumnRole.Machine,
			needs_human: ColumnRole.Attention,
			done: ColumnRole.TerminalDone,
			canceled: ColumnRole.TerminalCanceled,
		});
	});

	it("reads ops.v4: check and needs_human call for a person, waiting waits", () => {
		expect(rolesOfFlow(flows["ops.v4"] ?? KANBAN_SPEC)).toEqual({
			backlog: ColumnRole.Backlog,
			todo: ColumnRole.Queue,
			preparing: ColumnRole.Machine,
			working: ColumnRole.Machine,
			evaluating: ColumnRole.Machine,
			waiting: ColumnRole.Waiting,
			check: ColumnRole.Attention,
			needs_human: ColumnRole.Attention,
			done: ColumnRole.TerminalDone,
			canceled: ColumnRole.TerminalCanceled,
		});
	});

	it("reads claude-sol.v8: plan_review and pr_open are attention, epic is a goal", () => {
		const roles = rolesOfFlow(flows["claude-sol.v8"] ?? KANBAN_SPEC);

		expect(roles.plan_review).toBe(ColumnRole.Attention);
		expect(roles.pr_open).toBe(ColumnRole.Attention);
		expect(roles.review).toBe(ColumnRole.Attention);
		expect(roles.epic).toBe(ColumnRole.Goal);
		expect(roles.waiting).toBe(ColumnRole.Waiting);
		expect(roles.approval).toBe(ColumnRole.Machine);
		expect(roles.pr_opening).toBe(ColumnRole.Machine);
		expect(roles.planning).toBe(ColumnRole.Machine);
		expect(roles.ai_review).toBe(ColumnRole.Machine);
	});

	it("does not read a role from a stage name: a renamed stage keeps it", () => {
		const spec = {
			...KANBAN_SPEC,
			stages: {
				...KANBAN_SPEC.stages,
				signoff: KANBAN_SPEC.stages.review ?? { actions: [] },
			},
		};

		expect(columnRoleOf(spec, "signoff")).toBe(ColumnRole.Attention);
		expect(columnRoleOf(spec, "unknown_stage")).toBe(ColumnRole.Machine);
	});
});
