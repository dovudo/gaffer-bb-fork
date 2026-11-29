import { describe, expect, it } from "vitest";
import { recordedReview } from "../../test/fakes/hermes-cli.js";
import { Tone } from "../flow/index.js";
import { HermesStage } from "../hermes/stages.js";
import type { HermesCardView } from "../hermes/view.js";
import {
	acceptAllShown,
	briefAcceptRow,
	hermesAcceptRow,
	recommends,
} from "./accept-all.js";
import { AcceptState, applyInOrder } from "./accept-all-run.js";
import { guardOf } from "./accept-guard.js";
import { AcceptLook } from "./accept-look.js";
import type { OwnerBrief } from "./decision-owner.js";
import { pickAnswer } from "./hermes-card.js";

const action = (
	effect: string,
	over: { tone?: Tone; needsComment?: boolean } = {},
) => ({
	effect,
	label: effect,
	tone: over.tone ?? Tone.Primary,
	builtIn: false,
	needsComment: over.needsComment ?? false,
	relabeled: false,
	retoned: false,
});

const ACTIONS = [
	action("accept"),
	action("rework", { needsComment: true }),
	action("backlog"),
];

const owner = (recommended: number): OwnerBrief => ({
	goal: "Цель",
	now: "Сейчас.",
	question: "Принять результат?",
	options: [
		{
			label: "Принять",
			outcome: "Задача закроется",
			action: "accept",
			message: "",
		},
		{
			label: "Доработать",
			outcome: "Агент доделает",
			action: "rework",
			message: "Доделай",
		},
		{ label: "Отложить", outcome: "В бэклог", action: "backlog", message: "" },
	],
	recommended,
	why: "",
	verified: "",
	details: "",
	stale: false,
	staleReason: "",
	rule: null,
	appliedRule: null,
});

const hermesView = (): HermesCardView => {
	const item = recordedReview().items[0];

	if (!item) {
		throw new Error("fixture has no item");
	}

	return { ...item, stage: HermesStage.Owner, missing: false, error: null };
};

describe("«Принять все рекомендации» (ADR 0074)", () => {
	it("is shown once two waiting tasks recommend an answer: a ready brief or a parked Hermes card", () => {
		const briefed = { stage: "needs_human", briefQuestion: "Принять?" };
		const hermes = { stage: "needs_human", hermes: { line: "Когда?" } };
		const plain = { stage: "needs_human" };

		expect(recommends(briefed)).toBe(true);
		expect(recommends(hermes)).toBe(true);
		expect(recommends({ stage: "working", hermes: { line: "x" } })).toBe(false);
		expect(acceptAllShown([briefed, plain])).toBe(false);
		expect(acceptAllShown([briefed, hermes, plain])).toBe(true);
	});

	it("runs the recommended option unless it closes, merges or throws work away", () => {
		const keeps = briefAcceptRow(
			{ key: "ABC-1", title: "t" },
			owner(1),
			ACTIONS,
		);
		const closes = briefAcceptRow(
			{ key: "ABC-2", title: "t" },
			owner(0),
			ACTIONS,
		);

		expect(keeps.options.map((option) => option.confirm)).toEqual([
			true,
			false,
			false,
		]);
		expect(guardOf(keeps)).toBeNull();
		expect(guardOf(closes)).toBe(AcceptLook.Close);
	});

	it("answers a Hermes card with its first decision, the default recommended, as its card would", () => {
		const view = hermesView();
		const row = hermesAcceptRow({ key: "HRM-1", title: "t" }, view);
		const main = view.decisions[0];

		expect(row).toMatchObject({
			question: main?.question,
			recommended: main?.defaultIndex,
		});
		expect(row?.options.map((option) => option.label)).toEqual(main?.options);
		expect(
			hermesAcceptRow({ key: "HRM-1", title: "t" }, { ...view, decisions: [] }),
		).toBeNull();
		expect(pickAnswer(view, { [main?.id ?? ""]: 0 }, 1, null).answer).toEqual({
			choices: { [main?.id ?? ""]: 1 },
			text: null,
		});
	});

	it("applies the rows one after another and never stops at a refusal or an error", async () => {
		const order: string[] = [];
		const reports: [string, AcceptState][] = [];

		await applyInOrder(
			["a", "b", "c"],
			async (item) => {
				order.push(item);

				if (item === "a") {
					throw new Error("rejected (stale)");
				}

				return item === "b" ? "Gaffer: не та стадия" : null;
			},
			(item, result) => reports.push([item, result.state]),
		);

		expect(order).toEqual(["a", "b", "c"]);
		expect(reports).toEqual([
			["a", AcceptState.Running],
			["a", AcceptState.Refused],
			["b", AcceptState.Running],
			["b", AcceptState.Refused],
			["c", AcceptState.Running],
			["c", AcceptState.Done],
		]);
	});

	it("says a refusal in plain Russian", async () => {
		const reasons: string[] = [];

		await applyInOrder(
			["a"],
			async () => "Gaffer: rejected (stale)",
			(_item, result) => {
				if (result.state === AcceptState.Refused) {
					reasons.push(result.reason);
				}
			},
		);

		expect(reasons[0]).toBe(
			"Задача изменилась, пока вы решали; ничего не применено. Повторите или откройте задачу.",
		);
	});
});
