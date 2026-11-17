import { describe, expect, it } from "vitest";
import { parseBrief, verdictBrief } from "./brief.js";

describe("parseBrief", () => {
	it("reads 2-3 options, a 1-based recommendation, the why and the context", () => {
		expect(
			parseBrief({
				options: ["A :: a happens", "B :: b :: and more"],
				recommend: 2,
				why: " short ",
				context: "What happened.",
			}),
		).toEqual({
			ok: true,
			brief: {
				context: "What happened.",
				options: [
					{ label: "A", consequence: "a happens" },
					{ label: "B", consequence: "b :: and more" },
				],
				recommended: 1,
				why: "short",
			},
		});
	});

	it("gives no brief for a plain question, and one with only a context", () => {
		expect(parseBrief({ options: [] })).toEqual({ ok: true });
		expect(parseBrief({ options: [], context: "c" })).toMatchObject({
			brief: { context: "c", options: [], recommended: null },
		});
	});

	it("refuses one option, four options, a label without a consequence and a long context", () => {
		const four = ["a :: 1", "b :: 2", "c :: 3", "d :: 4"];

		expect(parseBrief({ options: ["a :: 1"] })).toMatchObject({ ok: false });
		expect(parseBrief({ options: four })).toMatchObject({ ok: false });
		expect(parseBrief({ options: ["a ::", "b :: 2"] })).toMatchObject({
			ok: false,
		});
		expect(parseBrief({ options: [], context: "x".repeat(401) })).toMatchObject(
			{ ok: false },
		);
	});
});

describe("verdictBrief", () => {
	it("turns an owner verdict's options into the stored brief", () => {
		expect(
			verdictBrief({
				context: null,
				options: [
					{ label: "A", consequence: "a" },
					{ label: "B", consequence: "b" },
				],
				recommended: 1,
				why: "w",
			}),
		).toEqual({
			context: null,
			options: [
				{ label: "A", consequence: "a" },
				{ label: "B", consequence: "b" },
			],
			recommended: 0,
			why: "w",
		});
		expect(
			verdictBrief({
				context: null,
				options: null,
				recommended: null,
				why: null,
			}),
		).toBeUndefined();
	});
});
