import { describe, expect, it } from "vitest";
import { hiddenEffects } from "../../src/board/hidden-effects.js";
import { ButtonId } from "../../src/board/ui.js";
import type { FlowSpec } from "../../src/spec/index.js";
import { visibleButtons } from "../../src/ui/index.js";
import type { Pinned } from "../../src/versions/index.js";
import { actionsPlus, kanban } from "../fixtures/spec-helpers.js";

const pinnedTo = (spec: FlowSpec): Pinned => ({
	ok: true,
	pin: 1,
	version: 1,
	spec,
});

// A KANBAN copy whose needs_human also lists `stop`, as `stop` is given (KANBAN's when undefined).
const stopOnNeedsHuman = (stop?: FlowSpec["effects"][string]): FlowSpec => {
	const spec = kanban();
	const effects = stop ? { ...spec.effects, stop } : spec.effects;

	return {
		...spec,
		stages: {
			...spec.stages,
			needs_human: { actions: actionsPlus(spec, "needs_human", "stop") },
		},
		effects,
	};
};

const releaseIn = (spec: FlowSpec, stageId: string) => {
	const hidden = hiddenEffects(pinnedTo(spec), stageId);

	return { hidden, buttons: visibleButtons(hidden) };
};

describe("a stop listed on a kanban stage", () => {
	it("hides Release when needs_human newly lists KANBAN's stop", () => {
		const shown = releaseIn(stopOnNeedsHuman(), "needs_human");

		expect(shown.hidden).toContain("stop");
		expect(shown.buttons).not.toContain(ButtonId.Release);
	});

	it("hides Release when needs_human lists a redefined stop", () => {
		const rework = kanban().effects.rework;
		const spec = stopOnNeedsHuman(
			rework ? { ...rework, label: "Send back" } : undefined,
		);
		const shown = releaseIn(spec, "needs_human");

		expect(shown.hidden).toContain("stop");
		expect(shown.buttons).not.toContain(ButtonId.Release);
	});

	it("keeps Release for review's KANBAN stop", () => {
		const shown = releaseIn(kanban(), "review");

		expect(shown.hidden).not.toContain("stop");
		expect(shown.buttons).toContain(ButtonId.Release);
	});
});
