import { describe, expect, it } from "vitest";
import { hostIdsOf } from "./source-path.js";

describe("hostIdsOf", () => {
	it("lists each host of a bb project's sources once", () => {
		expect(
			hostIdsOf({
				sources: [
					{ hostId: "host_a" },
					{ hostId: "host_b" },
					{ hostId: "host_a" },
				],
			}),
		).toEqual(["host_a", "host_b"]);
	});

	it("is empty for a bb project without sources", () => {
		expect(hostIdsOf({ sources: [] })).toEqual([]);
	});
});
