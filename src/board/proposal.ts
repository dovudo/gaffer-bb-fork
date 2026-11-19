import {
	addContract,
	mergeProposed,
	readContract,
	saveDraft,
} from "../contract/index.js";
import { validateBrief } from "../intake/index.js";
import {
	CommentKind,
	ProposalKind,
	ProposalStatus,
	type Task,
	TriageVerdict,
} from "../store/index.js";
import { type ProposalBody, readBody } from "../triage/index.js";
import { requireTaskByKey } from "./detail.js";
import { moveTo } from "./moves.js";
import { cancelTask, restartOf, runRestart } from "./proposal-restart.js";
import type { BoardPorts } from "./types.js";

const refuse = (message: string) => new Error(`Gaffer: ${message}`);

const pendingOf = (ports: BoardPorts, task: Task) => {
	const row = ports.store.pendingProposalOf(task.id);
	const body = row ? readBody(row.body) : null;

	if (!row || !body) {
		throw refuse(`${task.key} has no proposal waiting for you`);
	}

	return { row, body };
};

export const proposalView = (ports: BoardPorts, key: string) => {
	const task = requireTaskByKey(ports, key);
	const row = ports.store.pendingProposalOf(task.id);
	const body = row ? readBody(row.body) : null;

	return row && body
		? {
				id: row.id,
				kind: row.kind,
				taskKey: task.key,
				summary: body.summary,
				stoppedAt: body.stoppedAt,
				evidence: body.evidence,
				plan: body.plan,
				brief: body.brief,
				sourceLink: body.source.link,
			}
		: null;
};

// The brief the person approved: the edited one, checked like the model's, else the proposal's own.
const briefOf = (body: ProposalBody, edited: unknown) => {
	if (edited === undefined) {
		return body.brief;
	}

	const checked = validateBrief(edited);

	if (!checked.ok) {
		throw refuse(`invalid brief:\n- ${checked.errors.join("\n- ")}`);
	}

	return checked.value;
};

const planText = (summary: string, plan: readonly string[]) =>
	[
		"Triage proposal for finishing this work:",
		summary,
		"",
		...plan.map((step, index) => `${index + 1}. ${step}`),
	].join("\n");

const note = (ports: BoardPorts, task: Task, body: string) =>
	ports.store.addComment({
		taskId: task.id,
		kind: CommentKind.System,
		authorName: "Gaffer",
		body,
	});

// Accept (also what Approve in the editor does). A new task: its contract from the brief, then To start, which
// the queue starts. An existing task: the proposed criteria merged into its contract and the work restarted
// through the stage's own action; when the stage offers none, nothing is changed and the proposal stays.
export const acceptProposal = async (
	ports: BoardPorts,
	key: string,
	edited: unknown,
) => {
	const task = requireTaskByKey(ports, key);
	const { row, body } = pendingOf(ports, task);
	const brief = briefOf(body, edited);

	if (row.kind === ProposalKind.NewTask) {
		if (edited !== undefined) {
			ports.store.updateTask(task.id, {
				title: brief.title,
				description: brief.description,
			});
		}

		addContract(ports.store, task.id, brief.contract);
		await moveTo(ports, task, "todo");
		ports.store.decideProposal(row.id, ProposalStatus.Accepted, Date.now());
		note(
			ports,
			task,
			"Triage proposal accepted: the contract is written and the task is in To start.",
		);
		ports.changed();

		return { key, did: "Contract written, task moved to To start" };
	}

	const { restart, stage } = await restartOf(ports, task);

	if (!restart) {
		throw refuse(
			`${key} is in ${stage}, which offers no rework, retry, rebuild or start action, so the work cannot be restarted from here. The proposal is kept: move the task yourself, or use Not needed`,
		);
	}

	const saved = saveDraft(
		ports.store,
		task.id,
		mergeProposed(readContract(ports.store, task.id), brief.contract),
	);

	if (!saved.ok) {
		throw refuse(`the contract was not saved: ${saved.errors.join("; ")}`);
	}

	await runRestart(ports, task, restart, planText(body.summary, body.plan));
	ports.store.decideProposal(row.id, ProposalStatus.Accepted, Date.now());
	ports.changed();

	return { key, did: `Criteria merged, restarted by ${restart.label}` };
};

// Not needed: the proposal closes and the source counts as finished until it changes. A task triage made from an
// outside thread is canceled; an existing task stays as it was.
export const dismissProposal = async (ports: BoardPorts, key: string) => {
	const task = requireTaskByKey(ports, key);
	const { row, body } = pendingOf(ports, task);
	const now = Date.now();

	if (row.kind === ProposalKind.NewTask) {
		note(ports, task, "Dismissed in triage");
		await cancelTask(ports, task);
	}

	ports.store.decideProposal(row.id, ProposalStatus.Dismissed, now);
	ports.store.putTriageMark({
		sourceId: body.source.id,
		kind: body.source.kind,
		sourceUpdatedAt: body.source.updatedAt,
		verdict: TriageVerdict.Finished,
		proposalId: row.id,
		checkedAt: now,
	});

	ports.changed();

	return {
		key,
		did:
			row.kind === ProposalKind.NewTask
				? "Task canceled"
				: "Proposal closed, task left as it was",
	};
};
