import { describe, expect, it } from "vitest";
import {
	CopyLang,
	Costly,
	confirmCopy,
	copyLang,
	costlyOf,
} from "./confirm-copy.js";

describe("confirmCopy", () => {
	it("says what a merge does and that only a revert undoes it, with the label as the button", () => {
		expect(
			confirmCopy({ label: "Approve and merge", effect: "approve" }),
		).toEqual({
			sentence:
				"The branch is merged into main. Only a revert commit can undo a merge.",
			confirm: "Approve and merge",
			dismiss: "Cancel",
			destructive: false,
		});
	});

	it("does not offer “Cancel” as the way out of cancelling a task", () => {
		expect(confirmCopy({ label: "Cancel task" }).dismiss).toBe("Keep task");
		expect(confirmCopy({ label: "Отменить задачу" }).dismiss).toBe("Оставить");
	});

	it("speaks Russian for a Russian label, as on the decision card", () => {
		const copy = confirmCopy({ label: "Начать с нуля" });

		expect(copy.sentence).toBe(
			"Текущая ветка выбрасывается, задача начинается заново от main. Это нельзя отменить.",
		);
		expect(copy.dismiss).toBe("Отмена");
		expect(copy.destructive).toBe(true);
	});

	it("keeps the caller's sentence and warns plainly about an unknown action", () => {
		expect(confirmCopy({ label: "Wipe", sentence: "All gone." }).sentence).toBe(
			"All gone.",
		);
		expect(confirmCopy({ label: "Ship it" }).sentence).toBe(
			"“Ship it” runs at once and may not be undone.",
		);
	});
});

describe("costlyOf", () => {
	it("prefers the effect name, then reads the label most specific first", () => {
		expect(costlyOf("Whatever", "markMerged")).toBe(Costly.MarkMerged);
		expect(costlyOf("Mark merged")).toBe(Costly.MarkMerged);
		expect(costlyOf("Accept the branch as is")).toBe(Costly.Adopt);
		expect(costlyOf("Принять результат")).toBe(Costly.Accept);
		expect(costlyOf("Одобрить и влить")).toBe(Costly.Approve);
		expect(costlyOf("Revert the merge")).toBe(Costly.Revert);
		expect(costlyOf("Check now")).toBeNull();
		expect(costlyOf("Discard interview")).toBe(Costly.Delete);
		expect(costlyOf("Approve and start", "approvePlanStart")).toBeNull();
		expect(costlyOf("Утвердить план")).toBeNull();
	});

	it("tells the language by the label's letters", () => {
		expect(copyLang("Cancel")).toBe(CopyLang.En);
		expect(copyLang("Отменить")).toBe(CopyLang.Ru);
	});
});
