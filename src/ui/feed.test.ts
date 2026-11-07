import { expect, it } from "vitest";
import { isImageAttachment } from "./attachments.js";
import { buildFeed } from "./feed.js";
import { relativeTime } from "./relative-time.js";

const NOW = Date.UTC(2026, 9, 13, 12);
const S = 1000;
const M = 60 * S;
const H = 60 * M;
const D = 24 * H;

it("relativeTime steps from seconds to a short date", () => {
	expect(relativeTime(NOW - 59 * S, NOW)).toBe("just now");
	expect(relativeTime(NOW - 60 * S, NOW)).toBe("1m ago");
	expect(relativeTime(NOW - 59 * M, NOW)).toBe("59m ago");
	expect(relativeTime(NOW - H, NOW)).toBe("1h ago");
	expect(relativeTime(NOW - 23 * H, NOW)).toBe("23h ago");
	expect(relativeTime(NOW - D, NOW)).toBe("1d ago");
	expect(relativeTime(NOW - 6 * D, NOW)).toBe("6d ago");
	const week = relativeTime(NOW - 7 * D, NOW);
	expect(week).not.toMatch(/ago/);
	expect(week).toMatch(/6/);
	expect(relativeTime(NOW + 5 * S, NOW)).toBe("just now");
});

const comment = (id: string, createdAt: number, body = `comment ${id}`) => ({
	id,
	createdAt,
	body,
});

it("buildFeed merges comments, history and task events oldest first", () => {
	const feed = buildFeed({
		comments: [comment("c1", 20), comment("c2", 50)],
		history: [
			{ at: 30, event: "claimed", detail: null },
			{ at: 60, event: "merged", detail: "abcdef0123456789 main" },
		],
		events: [
			{ at: 10, kind: "created", payload: { key: "T-1", status: "backlog" } },
			{ at: 40, kind: "status", payload: { from: "backlog", to: "todo" } },
		],
	});
	expect(
		feed.map((item) => (item.kind === "comment" ? item.comment.id : item.text)),
	).toEqual([
		"created in backlog",
		"c1",
		"Picked up",
		"moved to todo",
		"c2",
		"Merged into main",
	]);
	const merged = feed[5];
	expect(merged?.kind === "event" && merged.tone).toBe("good");
	expect(merged?.kind === "event" && merged.detail).toBe("abcdef012345");
});

it("buildFeed shows triage-run and unknown-type, and leaves retry to the next attempt", () => {
	const feed = buildFeed({
		comments: [],
		history: [
			{ at: 10, event: "triage-run", detail: "wfr_t thr_folder" },
			{ at: 20, event: "unknown-type", detail: "type:nope" },
			{ at: 30, event: "claimed", detail: null },
			{ at: 40, event: "attempt-failed", detail: "tests failed" },
			{ at: 50, event: "retry", detail: "2" },
		],
		events: [],
	});
	expect(
		feed.map((item) =>
			item.kind === "event" ? [item.text, item.detail ?? null] : null,
		),
	).toEqual([
		["Triage started", null],
		["Waiting: unknown type label", "type:nope"],
		["Picked up", null],
		["Attempt 1 failed", "tests failed"],
	]);
});

it("buildFeed keeps source order for equal times", () => {
	const feed = buildFeed({
		comments: [comment("c1", 5)],
		history: [{ at: 5, event: "claimed", detail: null }],
		events: [
			{ at: 5, kind: "status", payload: { from: "todo", to: "in_progress" } },
		],
	});
	expect(
		feed.map((item) => (item.kind === "comment" ? item.comment.id : item.text)),
	).toEqual(["c1", "Picked up", "moved to in_progress"]);
});

it("buildFeed leaves out the latest review packet only", () => {
	const comments = [
		comment("p1", 1, "**Review: T-1 a** (attempt 1)"),
		comment("c1", 2),
		comment("p2", 3, "**Review: T-1 a** (attempt 2)"),
	];
	const ids = (packetId?: string) =>
		buildFeed({ comments, history: [], events: [], packetId }).map((item) =>
			item.kind === "comment" ? item.comment.id : item.text,
		);
	expect(ids()).toEqual(["p1", "c1"]);
	expect(ids("p1")).toEqual(["c1", "p2"]);
});

it("label changes read as added and removed labels", () => {
	const feed = buildFeed({
		comments: [],
		history: [],
		events: [
			{
				at: 1,
				kind: "labels",
				payload: { from: ["bug", "ui"], to: ["ui", "gaffer"] },
			},
		],
	});
	expect(feed.map((item) => item.kind === "event" && item.text)).toEqual([
		"added label gaffer",
		"removed label bug",
	]);
});

it("isImageAttachment keeps http(s) and data: refs named like images", () => {
	expect(
		isImageAttachment({ ref: "https://x.test/shot.PNG", title: null }),
	).toBe(true);
	expect(
		isImageAttachment({ ref: "http://x.test/a.jpeg?size=2", title: null }),
	).toBe(true);
	expect(
		isImageAttachment({ ref: "https://x.test/blob/123", title: "screen.webp" }),
	).toBe(true);
	expect(
		isImageAttachment({ ref: "data:image/png;base64,AAAA", title: null }),
	).toBe(true);
	for (const ext of ["jpg", "gif", "svg"])
		expect(
			isImageAttachment({ ref: `https://x.test/a.${ext}`, title: null }),
		).toBe(true);
	expect(
		isImageAttachment({ ref: "https://x.test/notes.pdf", title: null }),
	).toBe(false);
	expect(isImageAttachment({ ref: "/home/me/shot.png", title: null })).toBe(
		false,
	);
	expect(
		isImageAttachment({ ref: "file:///tmp/shot.png", title: "shot.png" }),
	).toBe(false);
	expect(
		isImageAttachment({ ref: "javascript:alert(1)//.png", title: null }),
	).toBe(false);
});

it("buildFeed shows Gaffer comments as event lines and drops the ones history repeats", () => {
	const gaffer = (id: string, createdAt: number, body: string) => ({
		...comment(id, createdAt, body),
		actor: "gaffer" as const,
	});
	const feed = buildFeed({
		comments: [
			gaffer("s1", 1_000, "Gaffer: stage building"),
			gaffer("s2", 2_000, "Gaffer: dispatched to haiku-demo"),
			gaffer("s3", 3_000, "Gaffer: checks passed"),
			gaffer("s4", 20_000, "Approve & merge by You"),
			gaffer("s5", 90_000, "Gaffer: stage todo"),
			{ ...comment("a1", 4_000, "done"), actor: "agent" as const },
		],
		history: [
			{ at: 500, event: "phase:impl", detail: null },
			{ at: 19_000, event: "board-approved", detail: null },
		],
		events: [],
	});
	expect(
		feed.map((item) =>
			item.kind === "comment"
				? item.comment.id
				: [item.text, item.actor, item.tone],
		),
	).toEqual([
		["Building", "gaffer", "neutral"],
		["Dispatched to haiku-demo", "gaffer", "neutral"],
		["Checks passed", "gaffer", "good"],
		"a1",
		["Approved by you", "you", "good"],
		["Stage todo", "gaffer", "neutral"],
	]);
});

it("buildFeed keeps a failing stage and the person's actions history does not repeat", () => {
	const gaffer = (id: string, createdAt: number, body: string) => ({
		...comment(id, createdAt, body),
		actor: "gaffer" as const,
	});
	const feed = buildFeed({
		comments: [
			gaffer("s1", 1_000, "Gaffer: stage needs_human"),
			gaffer("s2", 2_000, "Revert by You"),
			gaffer("s3", 60_000, "Approve & merge by You"),
			gaffer(
				"s4",
				70_000,
				"Gaffer: verify failed (attempt 1/3): npm test\nFAIL x.test.ts",
			),
		],
		history: [
			{ at: 500, event: "phase:impl", detail: null },
			{ at: 2_500, event: "claimed", detail: null },
		],
		events: [{ at: 80_000, kind: "status", payload: { to: "todo" } }],
	});
	expect(
		feed.map((item) =>
			item.kind === "comment"
				? item.comment.id
				: [item.text, item.actor, item.detail ?? null],
		),
	).toEqual([
		["Building", "gaffer", null],
		["Stage needs human", "gaffer", null],
		["Revert", "you", null],
		["Picked up", "gaffer", null],
		["Approve & merge", "you", null],
		["Verify failed (attempt 1/3): npm test", "gaffer", "FAIL x.test.ts"],
		["moved to todo", "gaffer", null],
	]);
});
