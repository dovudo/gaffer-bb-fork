import type { Task } from "gaffer";
import { describe, expect, it } from "vitest";
import type { BoardData } from "../flow/index.js";
import { fakeThreads } from "../threads/index.js";
import { signOf } from "./sign.js";
import { StuckKind } from "./types.js";

const core = (
	effectName: string | null,
	threadId?: string,
): Task<BoardData> => ({
	id: "core-1",
	flowName: "board",
	stageName: "building",
	data: { taskId: "t1", ...(threadId ? { threadId } : {}) },
	counter: 4,
	enteredAt: 3,
	effectName,
	effectState: null,
	createRequestId: null,
	lastRequestId: null,
	lastRequestCounter: null,
	lastError: null,
});

const world = (status: string, deleted = false) => {
	const fake = fakeThreads();

	fake.infos.set("thr-1", { status, deleted });
	fake.lastEvents.set("thr-1", 500);

	return fake;
};

describe("signOf", () => {
	it("takes a running effect for an effect that may hang, whatever the thread does", async () => {
		const fake = world("active");

		expect(
			(await signOf(fake.threads, core("verify", "thr-1"), true))?.kind,
		).toBe(StuckKind.Effect);
	});

	it("takes a stage with no builder, or a builder stage with no thread, for an idle stage", async () => {
		const fake = world("active");

		expect((await signOf(fake.threads, core(null, "thr-1"), false))?.kind).toBe(
			StuckKind.Idle,
		);
		expect((await signOf(fake.threads, core(null), true))?.kind).toBe(
			StuckKind.Idle,
		);
	});

	it("never takes a thread bb cannot read for gone: that would complete the stage", async () => {
		const fake = fakeThreads();

		expect((await signOf(fake.threads, core(null, "thr-x"), true))?.kind).toBe(
			StuckKind.Idle,
		);
	});

	it("takes a thread in error or deleted for ended, with its last event", async () => {
		for (const fake of [world("error"), world("idle", true)]) {
			expect(await signOf(fake.threads, core(null, "thr-1"), true)).toEqual({
				kind: StuckKind.Ended,
				threadId: "thr-1",
				status: fake.infos.get("thr-1")?.status,
				eventAt: 500,
			});
		}
	});

	it("leaves a thread that waits on an interaction to the ask path (ADR 0045)", async () => {
		const fake = world("active");

		fake.waitings.set("thr-1", "May I?");

		expect(await signOf(fake.threads, core(null, "thr-1"), true)).toBeNull();
	});

	it("takes a live thread for silent, with its newest event as the sign of life", async () => {
		const fake = world("idle");

		expect(await signOf(fake.threads, core(null, "thr-1"), true)).toEqual({
			kind: StuckKind.Silent,
			threadId: "thr-1",
			status: "idle",
			eventAt: 500,
		});
	});
});
