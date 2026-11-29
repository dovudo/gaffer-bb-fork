import { describe, expect, it } from "vitest";
import { recordedReview } from "../../test/fakes/hermes-cli.js";
import { HermesStage } from "../hermes/stages.js";
import { hermesAcceptRow } from "./accept-all.js";
import { guardOf } from "./accept-guard.js";
import { harmOfLabel } from "./accept-harm.js";
import { AcceptLook } from "./accept-look.js";

const hermesRow = (labels: string[]) => {
	const item = recordedReview().items[0];
	const main = item?.decisions[0];

	if (!item || !main) {
		throw new Error("fixture has no decision");
	}

	const view = {
		...item,
		stage: HermesStage.Owner,
		missing: false,
		error: null,
		decisions: [{ ...main, options: labels, defaultIndex: 0 }],
	};

	return hermesAcceptRow({ key: "HRM-1", title: "t" }, view);
};

describe("a Hermes option has no kind: its words decide (ADR 0090)", () => {
	it("names a merge, a close, a stop, an outward step and a destroying step in Russian or English", () => {
		expect(harmOfLabel("Слить ветку в основную")).toBe(AcceptLook.Merge);
		expect(harmOfLabel("Отменить задачу")).toBe(AcceptLook.Close);
		expect(harmOfLabel("Закрыть тикет")).toBe(AcceptLook.Close);
		expect(harmOfLabel("Остановить агента")).toBe(AcceptLook.Stop);
		expect(harmOfLabel("Отправить письмо клиенту")).toBe(AcceptLook.Outward);
		expect(harmOfLabel("Deploy to prod")).toBe(AcceptLook.Outward);
		expect(harmOfLabel("Удалить черновик")).toBe(AcceptLook.Destroy);
	});

	it("lets plain words through", () => {
		expect(harmOfLabel("Завтра в 10:00")).toBeNull();
		expect(harmOfLabel("Спросить мастера")).toBeNull();
		expect(harmOfLabel("Не удалось — попробовать ещё")).toBeNull();
	});

	it("leaves a Hermes card whose default option is harmful, and runs a plain one", () => {
		const risky = hermesRow(["Удалить старые записи", "Оставить"]);
		const plain = hermesRow(["В пятницу", "В понедельник"]);

		expect(risky && guardOf(risky)).toBe(AcceptLook.Destroy);
		expect(plain && guardOf(plain)).toBeNull();
	});
});
