import { describe, expect, it } from "vitest";
import { TriageVerdict } from "../store/index.js";
import { openStore } from "../store/test-db.js";
import { digestMessage } from "./digest.js";
import { unchanged } from "./gather.js";
import { byValue } from "./run.js";
import { type Source, SourceKind } from "./types.js";
import { pickProject } from "./write.js";

const source = (over: Partial<Source>): Source => ({
	kind: SourceKind.Thread,
	id: "thr_a",
	ref: "thr_a",
	title: "t",
	updatedAt: 100,
	link: "@thread:thr_a",
	threadId: "thr_a",
	bbProjectId: "bb",
	bbProjectName: "bb",
	task: null,
	column: null,
	note: null,
	status: "idle",
	tail: "",
	...over,
});

describe("unchanged", () => {
	it("is true only for a source not updated since its mark", () => {
		const store = openStore();
		const mark = {
			sourceId: "thr_a",
			kind: "thread",
			sourceUpdatedAt: 100,
			verdict: TriageVerdict.Finished,
			proposalId: null,
			checkedAt: 1,
		};

		expect(unchanged(store, source({}))).toBe(false);
		store.putTriageMark(mark);
		expect(unchanged(store, source({ updatedAt: 100 }))).toBe(true);
		expect(unchanged(store, source({ updatedAt: 50 }))).toBe(true);
		expect(unchanged(store, source({ updatedAt: 101 }))).toBe(false);
	});
});

describe("byValue", () => {
	it("puts Gaffer tasks before threads, then the most recent first", () => {
		const list = [
			source({ id: "old", updatedAt: 1 }),
			source({ id: "new", updatedAt: 9 }),
			source({ id: "task", kind: SourceKind.Task, updatedAt: 0 }),
		];

		expect(list.sort(byValue).map((item) => item.id)).toEqual([
			"task",
			"new",
			"old",
		]);
	});
});

describe("pickProject", () => {
	const one = { id: "1", prefix: "AAA", name: "A", bbProjectId: "bb" };
	const two = { id: "2", prefix: "BBB", name: "B", bbProjectId: "bb" };

	it("takes the only linked project, else the model's pick, else the first", () => {
		expect(pickProject([one], "BBB")).toBe(one);
		expect(pickProject([one, two], "BBB")).toBe(two);
		expect(pickProject([one, two], "nope")).toBe(one);
		expect(pickProject([], null)).toBeUndefined();
	});
});

describe("digestMessage", () => {
	it("names the count and the keys, and cuts a long list", () => {
		expect(digestMessage(["A-1", "A-2"]).title).toBe(
			"Triage: 2 unfinished found, proposals wait for you (A-1, A-2)",
		);
		expect(
			digestMessage(Array.from({ length: 9 }, (_, index) => `A-${index}`))
				.title,
		).toContain("(A-0, A-1, A-2, A-3, A-4, A-5 +3)");
	});
});
