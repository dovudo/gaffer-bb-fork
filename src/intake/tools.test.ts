import { describe, expect, it } from "vitest";
import { intakeWorld } from "../../test/fakes/intake-world.js";
import { briefInput, questionInput } from "./fixtures.js";
import { askQuestion, proposeBrief } from "./tools.js";
import { IntakeStatus } from "./types.js";

const TEXT = "Send a daily report";

const live = async () => {
	const w = intakeWorld();
	const { id } = await w.service.start({ tracker: w.project.id, text: TEXT });

	await w.service.idle();

	return { w, id };
};

describe("gaffer_intake_ask", () => {
	it("stores the question and counts it", async () => {
		const { w, id } = await live();
		const result = askQuestion(w.store, "thread-1", questionInput());

		expect(result.ok).toBe(true);
		expect(w.store.getIntakeSession(id)?.asked).toBe(1);
		expect(JSON.parse(w.store.getIntakeSession(id)?.pending ?? "null")).toEqual(
			questionInput(),
		);
	});

	it("refuses a thread that is not a session's own", async () => {
		const { w, id } = await live();
		const result = askQuestion(w.store, "thread-77", questionInput());

		expect(result).toEqual({
			ok: false,
			error: "this thread is not an intake interview",
		});
		expect(w.store.getIntakeSession(id)?.pending).toBeNull();
	});

	it("refuses a session that is over or waits for the person", async () => {
		const { w, id } = await live();

		proposeBrief(w.store, "thread-1", briefInput());
		expect(askQuestion(w.store, "thread-1", questionInput())).toMatchObject({
			ok: false,
			error: expect.stringContaining("reviewing it"),
		});

		for (const status of [
			IntakeStatus.Approved,
			IntakeStatus.Discarded,
			IntakeStatus.Failed,
		]) {
			w.store.patchIntakeSession(id, { status });
			expect(askQuestion(w.store, "thread-1", questionInput())).toMatchObject({
				ok: false,
				error: `this interview is over (${status})`,
			});
		}

		expect(w.store.getIntakeSession(id)?.asked).toBe(0);
	});

	it("lists what is wrong with a question", async () => {
		const { w } = await live();
		const one = { ...questionInput(), options: [questionInput().options[0]] };
		const same = {
			...questionInput(),
			options: [questionInput().options[0], questionInput().options[0]],
		};

		expect(askQuestion(w.store, "thread-1", one)).toMatchObject({
			ok: false,
			error: expect.stringContaining("give 2 to 4 options"),
		});
		expect(askQuestion(w.store, "thread-1", same)).toMatchObject({
			ok: false,
			error: expect.stringContaining("labels must differ"),
		});
		expect(askQuestion(w.store, "thread-1", { question: "" })).toMatchObject({
			ok: false,
		});
	});
});

describe("gaffer_intake_propose", () => {
	it("stores a valid brief, ends the round and clears the question", async () => {
		const { w, id } = await live();

		askQuestion(w.store, "thread-1", questionInput());

		const result = proposeBrief(w.store, "thread-1", briefInput());
		const row = w.store.getIntakeSession(id);

		expect(result.ok).toBe(true);
		expect(row).toMatchObject({ status: IntakeStatus.Proposed, pending: null });
		expect(JSON.parse(row?.brief ?? "null").title).toBe(briefInput().title);
	});

	it("refuses another thread, and a session that is already proposed or over", async () => {
		const { w, id } = await live();

		expect(proposeBrief(w.store, "thread-77", briefInput())).toMatchObject({
			ok: false,
			error: "this thread is not an intake interview",
		});
		expect(w.store.getIntakeSession(id)?.brief).toBeNull();

		proposeBrief(w.store, "thread-1", briefInput());

		const again = proposeBrief(w.store, "thread-1", {
			...briefInput(),
			title: "second",
		});

		expect(again).toMatchObject({ ok: false });
		expect(
			JSON.parse(w.store.getIntakeSession(id)?.brief ?? "null").title,
		).toBe(briefInput().title);

		w.store.patchIntakeSession(id, { status: IntakeStatus.Discarded });
		expect(proposeBrief(w.store, "thread-1", briefInput())).toMatchObject({
			ok: false,
			error: "this interview is over (discarded)",
		});
	});

	it("refuses an invalid brief with every problem listed and keeps the last good one", async () => {
		const { w, id } = await live();

		proposeBrief(w.store, "thread-1", briefInput());
		w.store.patchIntakeSession(id, { status: IntakeStatus.Interviewing });

		const bad = {
			...briefInput(),
			title: "",
			size: "huge",
			contract: {
				goal: "",
				criteria: [
					{ id: "c1", text: "a", check: { kind: "command", how: "" } },
					{
						id: "c1",
						text: "b",
						check: { kind: "inspect", how: "x" },
						status: "passed",
					},
				],
			},
			proposedCriteria: ["c7"],
		};
		const result = proposeBrief(w.store, "thread-1", bad);

		expect(result.ok).toBe(false);

		const error = result.ok ? "" : result.error;

		for (const part of [
			"call gaffer_intake_propose again",
			"title:",
			"size:",
			"contract.goal:",
			"contract.criteria.0.check.how:",
			'id "c1" is used more than once',
			"status and evidence are set by the evaluator",
		]) {
			expect(error).toContain(part);
		}

		expect(
			JSON.parse(w.store.getIntakeSession(id)?.brief ?? "null").title,
		).toBe(briefInput().title);
		expect(w.store.getIntakeSession(id)?.status).toBe(
			IntakeStatus.Interviewing,
		);
	});

	it("refuses a proposedCriteria id that no criterion has", async () => {
		const { w } = await live();
		const result = proposeBrief(w.store, "thread-1", {
			...briefInput(),
			proposedCriteria: ["c9"],
		});

		expect(result).toMatchObject({
			ok: false,
			error: expect.stringContaining('proposedCriteria: "c9"'),
		});
	});

	it("accepts criteria without ids and fills them in", async () => {
		const { w, id } = await live();
		const bare = briefInput().contract.criteria.map((item) => ({
			text: item.text,
			check: item.check,
		}));
		const result = proposeBrief(w.store, "thread-1", {
			...briefInput(),
			proposedCriteria: [],
			contract: { ...briefInput().contract, criteria: bare },
		});

		expect(result.ok).toBe(true);
		expect(
			JSON.parse(
				w.store.getIntakeSession(id)?.brief ?? "null",
			).contract.criteria.map((item: { id: string }) => item.id),
		).toEqual(["c1", "c2"]);
	});
});
