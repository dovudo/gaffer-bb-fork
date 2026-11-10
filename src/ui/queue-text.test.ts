import { expect, it } from "vitest";
import { queueLine } from "./queue-text.js";

it("shows the place and the reason, or only the reason for a held task", () => {
	expect(
		queueLine({
			position: 2,
			reason: "waits for a free slot (2 of 2 running in TPOPS)",
		}),
	).toBe("#2 · waits for a free slot (2 of 2 running in TPOPS)");
	expect(queueLine({ position: null, reason: "stopped by you" })).toBe(
		"stopped by you",
	);
});
