import { describe, expect, it } from "vitest";
import { type AcceptRow, briefAcceptRow } from "./accept-all.js";
import {
	KANBAN_PARKED,
	KANBAN_REVIEW,
	ownerBrief,
	TPG2,
	TPG3,
	TPG4,
} from "./accept-fixtures.js";
import { guardOf } from "./accept-guard.js";
import { AcceptLook, gateOf, needsTaskPanel } from "./accept-look.js";
import { action } from "./decision-fixtures.js";

const task = (key: string) => ({ key, title: key });

// The guard with option `index` recommended.
const lookOf = (row: AcceptRow, index: number) =>
	guardOf({ ...row, recommended: index });
const runs = (row: AcceptRow) => guardOf(row) === null;

describe("which option «Принять все» runs and which row the owner looks at himself", () => {
	it("runs a built-in action that has its own board RPC, and a spec action", () => {
		expect(needsTaskPanel(KANBAN_REVIEW, "rework")).toBe(false);
		expect(needsTaskPanel(KANBAN_PARKED, "investigate")).toBe(false);
		expect(needsTaskPanel([action("aiRetry")], "aiRetry")).toBe(false);
	});

	it("leaves to the task panel a built-in action with no board RPC of its own, and one the stage lost", () => {
		expect(needsTaskPanel([action("plan", { builtIn: true })], "plan")).toBe(
			true,
		);
		expect(needsTaskPanel(KANBAN_REVIEW, "investigate")).toBe(true);
	});

	it("runs an investigation (TPG-4), but not a rework whose brief left the agent's text empty (TPG-2)", () => {
		const tpg2 = briefAcceptRow(task("TPG-2"), TPG2, KANBAN_REVIEW);
		const tpg4 = briefAcceptRow(task("TPG-4"), TPG4, KANBAN_PARKED);

		expect(lookOf(tpg2, 0)).toBe(AcceptLook.Text);
		expect(lookOf(tpg4, 0)).toBeNull();
		expect(runs(tpg4)).toBe(true);
	});

	it("leaves to the owner a rebuild (TPG-3, «проверьте сами») and an approve (a merge)", () => {
		const tpg3 = briefAcceptRow(task("TPG-3"), TPG3, KANBAN_PARKED);
		const tpg2 = briefAcceptRow(task("TPG-2"), TPG2, KANBAN_REVIEW);

		expect(lookOf(tpg3, 0)).toBe(AcceptLook.Confirm);
		expect(runs(tpg3)).toBe(false);
		expect(lookOf(tpg2, 1)).toBe(AcceptLook.Merge);
	});

	it("sends to the task panel an option only it runs, and an option past the row's list", () => {
		const brief = ownerBrief("Что дальше?", [
			{ label: "Спланировать", outcome: "План.", action: "plan", message: "" },
			{ label: "Отменить", outcome: "Конец.", action: "cancel", message: "" },
		]);
		const row = briefAcceptRow(task("ABC-1"), brief, [
			action("plan", { builtIn: true }),
			action("cancel", { builtIn: true }),
		]);

		expect(lookOf(row, 0)).toBe(AcceptLook.Open);
		expect(lookOf(row, 5)).toBe(AcceptLook.Open);
		expect(runs(row)).toBe(false);
	});

	it("looks at a budget stop or a goal whatever the option, but an option only the task panel runs stays there", () => {
		const budget = briefAcceptRow(
			task("TPG-4"),
			TPG4,
			KANBAN_PARKED,
			AcceptLook.Budget,
		);
		const goal = briefAcceptRow(
			task("TPG-4"),
			TPG4,
			KANBAN_PARKED,
			AcceptLook.Goal,
		);
		const lost = briefAcceptRow(
			task("TPG-4"),
			TPG4,
			KANBAN_REVIEW,
			AcceptLook.Goal,
		);

		expect(lookOf(budget, 0)).toBe(AcceptLook.Budget);
		expect(runs(budget)).toBe(false);
		expect(lookOf(goal, 0)).toBe(AcceptLook.Goal);
		expect(lookOf(lost, 0)).toBe(AcceptLook.Open);
	});

	it("reads the gate from the task: the budget stopped it, or it has tasks under it", () => {
		const usage = (stoppedByBudget: boolean) => ({ stoppedByBudget });

		expect(gateOf({ tokenUsage: usage(true), children: [] })).toBe(
			AcceptLook.Budget,
		);
		expect(gateOf({ tokenUsage: usage(false), children: [{}] })).toBe(
			AcceptLook.Goal,
		);
		expect(gateOf({ children: [] })).toBeNull();
	});
});
