import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { versionedClis } from "../../test/fakes/versioned-cli.js";
import { wakeActionOf } from "../engine/index.js";
import { actionTarget, type FlowSpec } from "../spec/index.js";

// The flows that run the evaluator loop (ADR 0052): ops.v4 from ops.v3, claude-sol.v8 from claude-sol.v7.
const validate = ["flow", "validate", "flow.json"];
const ctx = { cwd: "/work" };
const fresh = versionedClis();
const text = (name: string) =>
	readFileSync(
		new URL(`../../flows-proposed/${name}`, import.meta.url),
		"utf8",
	);
const read = (name: string): FlowSpec => JSON.parse(text(name));

describe.each([
	["ops.v3.flow.json", "ops.v4.flow.json"],
	["claude-sol.v7.flow.json", "claude-sol.v8.flow.json"],
])("flows-proposed/%s -> %s", (_old, name) => {
	it("is accepted by flow validate", async () => {
		const cli = fresh({ "/work/flow.json": text(name) });
		const json = await cli.json(validate, ctx);

		expect(json.body).toMatchObject({ valid: true });
	});

	it("has no Cyrillic text", () => {
		expect(text(name)).not.toMatch(/[А-Яа-яЁё]/);
	});

	it("keeps the old version as it was", () => {
		expect(text(_old)).not.toBe(text(name));
		expect(read(_old).stages.evaluating).toBeUndefined();
	});

	it("evaluating starts the evaluator and a person can cancel and hand it over", () => {
		const spec = read(name);
		const stage = spec.stages.evaluating;

		expect(stage?.onEnter).toBe("evaluate");
		expect(spec.effects.evaluate?.block).toBe("evaluate");

		const targets = (stage?.actions ?? []).map((action) =>
			actionTarget(spec, action),
		);

		expect(targets).toContain("canceled");
		expect(
			targets.some((target) => target === "needs_human" || target === "review"),
		).toBe(true);
	});

	it("waiting can be woken by hand and left, and needs_human can repeat the evaluation", () => {
		const spec = read(name);

		expect(spec.stages.waiting?.actions).toEqual(
			expect.arrayContaining(["wakeNow", "backlog", "cancel"]),
		);
		expect(spec.stages.waiting?.onEnter).toBeUndefined();
		expect(spec.effects.wakeNow?.block).toBe("wake");
		expect(wakeActionOf(spec, "waiting")).toBe("wakeNow");
		expect(spec.effects.wakeNow?.params.stage).toBe(
			name.startsWith("ops") ? "working" : "building",
		);
		expect(spec.stages.waiting?.attention).toBe(false);
		expect(spec.stages.needs_human?.actions).toContain("evalRetry");
		expect(actionTarget(spec, "evalRetry")).toBe("evaluating");
	});

	it("the builder starts a new session every round and ends in evaluating", () => {
		const spec = read(name);
		const build = Object.values(spec.effects).find(
			(effect) => effect.block === "build",
		);

		expect(build?.params).toMatchObject({
			fresh: true,
			finished: expect.any(String),
		});
	});
});

describe("ops.v4 differs from ops.v3 where the loop needs it", () => {
	const spec = read("ops.v4.flow.json");

	it("working finishes into evaluating, not check", () => {
		expect(spec.effects.work?.params).toEqual({
			finished: "evaluating",
			fresh: true,
		});
		expect(actionTarget(spec, "worked")).toBe("evaluating");
	});

	it("the evaluator's routes: a person's check, or done by itself with `auto`; back to working, waiting", () => {
		expect(spec.effects.evaluate?.params).toMatchObject({
			done: "check",
			auto: "done",
			rework: "working",
			wait: "waiting",
			human: "check",
			maxRounds: 6,
		});
	});

	it("a task without a contract still goes to the person's check, as in ops.v3", () => {
		expect(spec.effects.evaluate?.params).toMatchObject({ plain: "check" });
		expect(read("ops.v3.flow.json").effects.worked?.params).toEqual({
			stage: "check",
		});
	});
});

describe("claude-sol.v8 differs from claude-sol.v7 where the loop needs it", () => {
	const spec = read("claude-sol.v8.flow.json");
	const old = read("claude-sol.v7.flow.json");

	it("the AI review passes into evaluating, and a finished evaluation takes the old approval route", () => {
		expect(spec.effects.aiReview?.params).toMatchObject({
			pass: "evaluating",
			fail: "building",
		});
		expect(spec.effects.evaluate?.params).toMatchObject({
			done: "approval",
			auto: "merging",
			rework: "building",
			wait: "waiting",
			human: "review",
		});
		expect(old.effects.aiReview?.params).toMatchObject({ pass: "approval" });
	});

	it("everything else about the old stages is the same", () => {
		for (const [id, stage] of Object.entries(old.stages)) {
			if (id !== "needs_human") {
				expect(spec.stages[id]).toEqual(stage);
			}
		}

		for (const id of ["merge", "openPr", "verify"]) {
			expect(spec.effects[id]).toEqual(old.effects[id]);
		}

		// The approval gate only learns that an evaluator ran before it (ADR 0056).
		expect(spec.effects.gate).toEqual({
			...old.effects.gate,
			params: { ...old.effects.gate?.params, evaluated: true },
		});
	});
});
