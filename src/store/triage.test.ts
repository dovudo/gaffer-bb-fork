import { describe, expect, it } from "vitest";
import { openStore } from "./test-db.js";
import { ProposalKind, ProposalStatus, TriageVerdict } from "./triage.js";

const setup = () => {
	const store = openStore();
	const project = store.createProject({ prefix: "ABC", name: "Demo" });
	const task = store.createTask({ projectId: project.id, title: "t" });

	return { store, task };
};

describe("triage marks", () => {
	it("keeps one row per source and replaces it on a new verdict", () => {
		const { store } = setup();
		const mark = {
			sourceId: "thr_a",
			kind: "thread",
			sourceUpdatedAt: 10,
			verdict: TriageVerdict.Finished,
			proposalId: null,
			checkedAt: 11,
		};

		expect(store.getTriageMark("thr_a")).toBeUndefined();
		store.putTriageMark(mark);
		store.putTriageMark({
			...mark,
			sourceUpdatedAt: 20,
			verdict: TriageVerdict.Unfinished,
			proposalId: "prp_1",
		});

		expect(store.getTriageMark("thr_a")).toMatchObject({
			sourceUpdatedAt: 20,
			verdict: TriageVerdict.Unfinished,
			proposalId: "prp_1",
		});
	});
});

describe("proposals", () => {
	const add = (
		store: ReturnType<typeof setup>["store"],
		taskId: string,
		id: string,
	) =>
		store.addProposal({
			id,
			kind: ProposalKind.ContinueTask,
			taskId,
			threadId: null,
			runId: "run_1",
			body: "{}",
			now: 5,
		});

	it("starts pending, is found by task and by run, and is decided once", () => {
		const { store, task } = setup();

		add(store, task.id, "prp_1");

		expect(store.pendingProposalOf(task.id)?.id).toBe("prp_1");
		expect(store.listPendingProposals().map((row) => row.id)).toEqual([
			"prp_1",
		]);
		expect(store.listRunProposals("run_1")).toHaveLength(1);
		expect(store.decideProposal("prp_1", ProposalStatus.Accepted, 9)).toBe(
			true,
		);
		expect(store.decideProposal("prp_1", ProposalStatus.Dismissed, 10)).toBe(
			false,
		);
		expect(store.getProposal("prp_1")).toMatchObject({
			status: ProposalStatus.Accepted,
			decidedAt: 9,
		});
		expect(store.pendingProposalOf(task.id)).toBeUndefined();
	});
});
