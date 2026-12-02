import { describe, expect, it } from "vitest";
import { BriefState } from "../store/index.js";
import { openStore } from "../store/test-db.js";
import { contextOf } from "./facts.js";
import { TPOPS8_BRIEF, TPOPS8_FACTS } from "./fixtures-tpops8.js";
import { submitBrief } from "./tool.js";

const setup = () => {
	const store = openStore();
	const project = store.createProject({ prefix: "TPOPS", name: "Ops" });
	const task = store.createTask({ projectId: project.id, title: "Gmail T5" });

	store.queueBrief(task.id, 7);
	store.startBrief(task.id, 7, 1000);
	store.armBrief(task.id, 7, JSON.stringify(contextOf(TPOPS8_FACTS)), 500);
	store.setBriefThread(
		task.id,
		7,
		"thr-brief",
		"claude-code/claude-sonnet-5-5",
	);

	return { store, task };
};

const bad = { ...TPOPS8_BRIEF, now: "Агент спрашивает про report_import." };

describe("the briefer's tool (ADR 0069)", () => {
	it("stores a good brief as the task's brief for that stop", () => {
		const { store, task } = setup();

		expect(submitBrief(store, "thr-brief", TPOPS8_BRIEF)).toMatchObject({
			ok: true,
		});
		expect(store.getBrief(task.id)).toMatchObject({
			state: BriefState.Ready,
			counter: 7,
			waitingSince: 500,
			rule: null,
		});
		expect(JSON.parse(store.getBrief(task.id)?.body ?? "{}")).toMatchObject({
			question: TPOPS8_BRIEF.question,
		});
	});

	it("refuses a bad brief with its problems twice, then gives the brief up", () => {
		const { store, task } = setup();

		for (const _ of [1, 2]) {
			const handed = submitBrief(store, "thr-brief", bad);

			expect(handed.ok).toBe(false);
			expect(handed.text).toContain("Fix these and call gaffer_brief again");
			expect(handed.text).toContain(
				'"report_import" is a snake_case identifier',
			);
		}

		expect(store.getBrief(task.id)?.state).toBe(BriefState.Running);
		expect(submitBrief(store, "thr-brief", bad).text).toContain("given up");
		expect(store.getBrief(task.id)).toMatchObject({
			state: BriefState.Failed,
			error: expect.stringContaining("refused 3 times"),
		});
	});

	it("refuses a thread that is not writing a brief, and a second report", () => {
		const { store } = setup();

		expect(submitBrief(store, "thr-other", TPOPS8_BRIEF).ok).toBe(false);
		expect(submitBrief(store, "thr-brief", TPOPS8_BRIEF).ok).toBe(true);
		expect(submitBrief(store, "thr-brief", TPOPS8_BRIEF)).toMatchObject({
			ok: false,
			text: expect.stringContaining("not writing a brief"),
		});
	});
});
