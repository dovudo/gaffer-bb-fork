import { describe, expect, it } from "vitest";
import { flowPick, flowSettled } from "./flow-form.js";

const redo = { effect: "redo", needsComment: true };
const triage = { effect: "triage", needsComment: false };

describe("Flow actions form", () => {
	it("runs a plain action at once and keeps the open form", () => {
		expect(flowPick(null, triage)).toEqual({ asking: null, run: true });
		expect(flowPick("redo", triage)).toEqual({ asking: "redo", run: true });
	});

	it("opens and closes a change request's form without running it", () => {
		expect(flowPick(null, redo)).toEqual({ asking: "redo", run: false });
		expect(flowPick("redo", redo)).toEqual({ asking: null, run: false });
		expect(flowPick("other", redo)).toEqual({ asking: "redo", run: false });
	});

	it("keeps the draft on a refusal and clears it on success", () => {
		const form = { asking: "redo", comment: "tighten" };

		expect(flowSettled(form, "Gaffer: no")).toEqual({
			...form,
			error: "Gaffer: no",
		});
		expect(flowSettled(form, null)).toEqual({
			asking: null,
			comment: "",
			error: null,
		});
	});
});
