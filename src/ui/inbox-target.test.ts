import { describe, expect, it } from "vitest";
import { inboxTarget } from "./inbox-target.js";

const TP = { id: "p1", prefix: "TP" };
const OPS = { id: "p2", prefix: "OPS" };

describe("where a suggestion would go", () => {
	it("is the team's project until one is picked, then the picked one", () => {
		expect(inboxTarget({ project: TP }, null, [TP, OPS])).toBe("TP");
		expect(inboxTarget({ project: TP }, OPS.id, [TP, OPS])).toBe("OPS");
		expect(inboxTarget({ project: null }, OPS.id, [TP, OPS])).toBe("OPS");
	});

	it("is nowhere when the team maps to no project and none is picked", () => {
		expect(inboxTarget({ project: null }, null, [TP, OPS])).toBeNull();
		expect(inboxTarget({ project: TP }, "gone", [TP, OPS])).toBeNull();
	});
});
