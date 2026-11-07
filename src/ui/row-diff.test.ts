import { expect, it } from "vitest";
import { flipDeltas, mergeRows, statusChanges } from "./row-diff.js";

const row = (key: string, version = 1, status = "todo", title = key) => ({
	key,
	version,
	status,
	title,
});

it("mergeRows keeps the identity of unchanged rows and takes changed ones", () => {
	const prev = [row("A"), row("B")];
	const next = mergeRows(prev, [row("A"), row("B", 2, "building")]);
	expect(next[0]).toBe(prev[0]);
	expect(next[1]).not.toBe(prev[1]);
	expect(next[1]?.status).toBe("building");
});

it("mergeRows treats same version but different content as changed", () => {
	const prev = [row("A")];
	expect(mergeRows(prev, [row("A", 1, "todo", "renamed")])[0]).not.toBe(
		prev[0],
	);
});

it("mergeRows returns prev when nothing changed and next on first load", () => {
	const prev = [row("A"), row("B")];
	expect(mergeRows(prev, [row("A"), row("B")])).toBe(prev);
	expect(mergeRows(prev, [row("B"), row("A")])).not.toBe(prev);
	const first = [row("A")];
	expect(mergeRows(null, first)).toBe(first);
});

it("statusChanges lists changed statuses except pending human actions and new rows", () => {
	const prev = [row("A", 1, "todo"), row("B", 1, "todo"), row("C", 1, "todo")];
	const next = [
		row("A", 2, "building"),
		row("B", 2, "done"),
		row("C", 1, "todo"),
		row("D", 1, "todo"),
	];
	expect(statusChanges(prev, next, new Set(["B"]))).toEqual(["A"]);
	expect(statusChanges(null, next, new Set())).toEqual([]);
});

it("flipDeltas returns the offset back to the old place and skips zero deltas", () => {
	const prev = new Map([
		["A", { x: 0, y: 100 }],
		["B", { x: 10, y: 10 }],
	]);
	const next = new Map([
		["A", { x: 0, y: 40 }],
		["B", { x: 10, y: 10 }],
		["C", { x: 5, y: 5 }],
	]);
	expect([...flipDeltas(prev, next)]).toEqual([["A", { x: 0, y: 60 }]]);
});
