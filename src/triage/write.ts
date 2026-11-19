import {
	CommentKind,
	LiveStatus,
	ProposalKind,
	REFERENCE_PRESET,
	TriageVerdict,
} from "../store/index.js";
import type { TriageDeps } from "./deps.js";
import type { ProposalAnswer } from "./schemas.js";
import {
	type ProjectRef,
	type ProposalBody,
	type Source,
	SourceKind,
	type TriageItem,
} from "./types.js";

export const TRIAGE_AUTHOR = "Triage";

const withLink = (description: string, link: string) =>
	description.includes(link)
		? description
		: `${description.trimEnd()}\n\nSource thread: ${link}`;

const bodyOf = (
	source: Source,
	answer: ProposalAnswer,
	item: TriageItem,
	taskKey: string,
): ProposalBody => ({
	summary: answer.summary,
	plan: answer.plan,
	brief: {
		...answer.brief,
		description: withLink(answer.brief.description, source.link),
	},
	stoppedAt: item.stoppedAt,
	evidence: item.evidence,
	source: {
		kind: source.kind,
		id: source.id,
		updatedAt: source.updatedAt,
		link: source.link,
	},
	taskKey,
});

// The project a task for an outside thread goes to: the only one linked to its bb project, else the model's pick.
export const pickProject = (
	linked: readonly ProjectRef[],
	pick: string | null,
): ProjectRef | undefined =>
	linked.length === 1
		? linked[0]
		: (linked.find((item) => item.prefix === pick) ?? linked[0]);

export type Written = { proposalId: string; taskKey: string };

// Saves one proposal. An outside thread gets its Gaffer task now, in the backlog, with the thread attached as a
// reference (never changed or messaged); a Gaffer task only gets the proposal. The mark is written last, so a
// source whose write failed is looked at again.
export const writeProposal = async (
	deps: TriageDeps,
	runId: string,
	source: Source,
	item: TriageItem,
	answer: ProposalAnswer,
	project: ProjectRef | undefined,
): Promise<Written> => {
	const id = `prp_${deps.newId()}`;
	let taskId: string;
	let taskKey: string;

	if (source.kind === SourceKind.Task && source.task) {
		taskId = source.task.taskId;
		taskKey = source.task.key;
	} else if (project) {
		const body = bodyOf(source, answer, item, "");
		const created = await deps.createTask({
			tracker: project.id,
			title: answer.brief.title,
			description: body.brief.description,
		});

		taskId = created.id;
		taskKey = created.key;
		deps.store.attachThread({
			taskId,
			threadId: source.threadId,
			presetName: REFERENCE_PRESET,
			title: `Source thread: ${source.title}`,
			liveStatus: LiveStatus.Idle,
		});
		deps.store.addComment({
			taskId,
			kind: CommentKind.System,
			authorName: TRIAGE_AUTHOR,
			body: `Proposed by triage: ${answer.summary}\n\nThe source thread ${source.link} is attached for reference; the thread itself was not changed.`,
		});
	} else {
		throw new Error(`no project for ${source.ref}`);
	}

	deps.store.addProposal({
		id,
		kind:
			source.kind === SourceKind.Task
				? ProposalKind.ContinueTask
				: ProposalKind.NewTask,
		taskId,
		threadId: source.threadId,
		runId,
		body: JSON.stringify(bodyOf(source, answer, item, taskKey)),
		now: deps.now(),
	});
	deps.store.putTriageMark({
		sourceId: source.id,
		kind: source.kind,
		sourceUpdatedAt: source.updatedAt,
		verdict: TriageVerdict.Unfinished,
		proposalId: id,
		checkedAt: deps.now(),
	});

	return { proposalId: id, taskKey };
};
