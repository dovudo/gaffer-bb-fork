import { describe, expect, it } from "vitest";
import { Tone } from "../board/ui.js";
import { briefAcceptRow, emptyAcceptRow } from "./accept-all.js";
import { ownerBrief } from "./accept-fixtures.js";
import { acceptLine, guardOf } from "./accept-guard.js";
import { AcceptLook } from "./accept-look.js";
import { lookLine } from "./accept-reason.js";
import { action } from "./decision-fixtures.js";
import type { OwnerOption } from "./decision-owner.js";

const task = { key: "ABC-1", title: "t" };
const SAFE: OwnerOption = {
	label: "Разобраться",
	outcome: "Агент напишет отчёт.",
	action: "investigate",
	message: "",
};

// A brief recommending `option` on a stage of `actions` (plus the safe investigation).
const guardFor = (
	option: OwnerOption,
	actions = [action(option.action)],
	over: { stale?: boolean; gate?: AcceptLook.Budget | AcceptLook.Goal } = {},
) => {
	const brief = {
		...ownerBrief("Что дальше?", [option, SAFE]),
		stale: over.stale ?? false,
		staleReason: over.stale ? "сделано в другой задаче" : "",
	};

	return guardOf(
		briefAcceptRow(task, brief, [...actions, action("investigate")], over.gate),
	);
};

const pick = (actionId: string, message = ""): OwnerOption => ({
	label: "Сделать",
	outcome: "Что-то будет.",
	action: actionId,
	message,
});

describe("the guard of «Принять все рекомендации» (ADR 0091)", () => {
	it("runs a safe recommendation and says it as «option → outcome»", () => {
		const brief = ownerBrief("Что дальше?", [SAFE, pick("rebuild")]);
		const row = briefAcceptRow(task, brief, [action("investigate")]);

		expect(guardOf(row)).toBeNull();
		expect(acceptLine(row)).toBe("Разобраться → Агент напишет отчёт.");
	});

	it("leaves to the owner a merge, a close, a cancel, a stop, an outward step, a destroying step", () => {
		expect(guardFor(pick("approve"))).toBe(AcceptLook.Merge);
		expect(guardFor(pick("markMerged"))).toBe(AcceptLook.Merge);
		expect(guardFor(pick("cancel"))).toBe(AcceptLook.Close);
		expect(guardFor(pick("stop"))).toBe(AcceptLook.Stop);
		expect(guardFor(pick("deployProd"))).toBe(AcceptLook.Outward);
		expect(guardFor(pick("revert"))).toBe(AcceptLook.Destroy);
	});

	it("judges a spec action by the stage it leads to and its tone, not by the option's words", () => {
		const finish = action("ship", { target: "done" });
		const burn = action("wipeOut", { tone: Tone.Destructive });
		const harmless = { ...pick("toReview"), label: "Удалить и отменить всё" };

		expect(guardFor(pick("ship"), [finish])).toBe(AcceptLook.Close);
		expect(guardFor(pick("wipeOut"), [burn])).toBe(AcceptLook.Destroy);
		expect(guardFor(harmless, [action("toReview")])).toBeNull();
	});

	it("leaves an option that needs the owner's text, unless the brief wrote it", () => {
		const rework = [action("rework", { builtIn: true })];
		const answer = [action("answer", { needsComment: true })];

		expect(guardFor(pick("rework"), rework)).toBe(AcceptLook.Text);
		expect(guardFor(pick("answer"), answer)).toBe(AcceptLook.Text);
		expect(guardFor(pick("rework", "Добавь тесты."), rework)).toBeNull();
	});

	it("keeps the existing reasons: the card's second press, the budget, a goal, the task panel", () => {
		expect(
			guardFor(pick("rebuild"), [action("rebuild", { builtIn: true })]),
		).toBe(AcceptLook.Confirm);
		expect(guardFor(SAFE, [], { gate: AcceptLook.Budget })).toBe(
			AcceptLook.Budget,
		);
		expect(guardFor(SAFE, [], { gate: AcceptLook.Goal })).toBe(AcceptLook.Goal);
		expect(guardFor(pick("plan"), [action("plan", { builtIn: true })])).toBe(
			AcceptLook.Open,
		);
	});

	it("leaves a task the brief calls stale, with the brief's reason", () => {
		expect(guardFor(SAFE, [], { stale: true })).toBe(AcceptLook.Stale);
		expect(lookLine(AcceptLook.Stale, "сделано в другой задаче")).toBe(
			"Разбор считает задачу устаревшей: сделано в другой задаче",
		);
	});

	it("leaves a task with no recommendation to run", () => {
		const row = emptyAcceptRow({
			...task,
			stage: "needs_human",
			briefQuestion: "Что дальше?",
		});

		expect(guardOf(row)).toBe(AcceptLook.None);
		expect(row.question).toBe("Что дальше?");
	});
});
