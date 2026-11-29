import { saveDraft } from "../contract/index.js";
import { PlanFlow } from "../plan/index.js";
import { RUNBOOK_LIMIT } from "../settings/index.js";
import { goalNotes } from "./brief-text.js";
import type { IntakeDeps } from "./deps.js";
import { cleanup, stopThread } from "./finish.js";
import { appendedRunbook, fitsRunbook } from "./runbook.js";
import { sessionOf } from "./session.js";
import { type Brief, BriefSize, IntakeStatus, type Session } from "./types.js";
import { validateBrief } from "./validate.js";

const refuse = (message: string) => new Error(`Gaffer: ${message}`);

// A task: created in the backlog, then its contract is saved as the owner's approved one. Nothing is started.
// The key is recorded between the two writes, so a crash and a second approve reuse the task.
const approveTask = async (
	deps: IntakeDeps,
	session: Session,
	brief: Brief,
) => {
	const known = session.taskKey
		? deps.store.getTaskByKey(session.taskKey)
		: undefined;
	const task =
		known ??
		(await deps.createTask({
			tracker: session.projectId,
			title: brief.title,
			description: brief.description,
			...(session.presetOverride === null
				? {}
				: { preset: session.presetOverride }),
		}));

	deps.store.patchIntakeSession(session.id, { taskKey: task.key });

	const saved = saveDraft(deps.store, task.id, brief.contract);

	if (!saved.ok) {
		throw refuse(`the contract was not saved: ${saved.errors.join("; ")}`);
	}

	return task.key;
};

// A goal: through the planner's own path, with the brief as its goal and notes.
const approveGoal = async (
	deps: IntakeDeps,
	session: Session,
	brief: Brief,
) => {
	if (session.taskKey) {
		return session.taskKey;
	}

	const goal = await deps.createGoal({
		tracker: session.projectId,
		goal: brief.contract.goal,
		notes: goalNotes(brief),
		title: brief.title,
	});

	deps.store.patchIntakeSession(session.id, { taskKey: goal.key });

	return goal.key;
};

const today = () => new Date().toISOString().slice(0, 10);

// The runbook the project gets when the person ticked "Add this to the project runbook", else null (ADR 0055).
// `key` is the key the work got, or a stand-in of the same size before it exists.
const runbookToAdd = (
	deps: IntakeDeps,
	session: Session,
	brief: Brief,
	accept: boolean,
	key: string,
) =>
	accept
		? appendedRunbook(
				deps.store.getSettings(session.projectId).runbook,
				brief.contract.runbook,
				key,
				today(),
			)
		: null;

// Before anything is created: an addition that would not fit the setting refuses the approval, so the person
// can shorten it or untick the box instead of getting a task and a lost addition.
const checkRunbookFits = (
	deps: IntakeDeps,
	session: Session,
	brief: Brief,
	accept: boolean,
) => {
	const project = deps.store.getProject(session.projectId);
	const stand = `${project?.prefix ?? "KEY"}-${project?.nextTaskNumber ?? 0}`;
	const next = runbookToAdd(deps, session, brief, accept, stand);

	if (next !== null && !fitsRunbook(next)) {
		throw refuse(
			`the project runbook would be longer than ${RUNBOOK_LIMIT} characters with this addition: shorten the runbook in Settings, or untick "Add this to the project runbook"`,
		);
	}
};

// Appends the addition after the work exists; a failure is a warning, the task and the approval stand.
const addToRunbook = (
	deps: IntakeDeps,
	session: Session,
	brief: Brief,
	accept: boolean,
	key: string,
) => {
	try {
		const next = runbookToAdd(deps, session, brief, accept, key);

		if (next !== null) {
			deps.store.updateSettings(session.projectId, { runbook: next });
		}
	} catch (error) {
		deps.warn(
			`intake ${session.id}: the project runbook was not updated: ${error instanceof Error ? error.message : String(error)}`,
		);
	}
};

// The project the work is created in must exist, be active and have a flow that can run it: a goal needs
// planning, a code task needs git. The refusal is made before anything exists and names the projects that can.
const checkProject = (deps: IntakeDeps, projectId: string, brief: Brief) => {
	const project = deps.store.getProject(projectId);

	if (!project) {
		throw refuse(`project ${projectId} not found`);
	}

	if (project.archivedAt) {
		throw refuse(
			`project ${project.prefix} is archived: restore it or choose another`,
		);
	}

	const can = (id: string) => {
		const found = deps.capabilities?.(id);

		if (!found) {
			return { ok: true, problems: [] as string[] };
		}

		const problems = [
			...(brief.size === BriefSize.Goal && !found.planning
				? ["its flow has no planning, which a goal needs"]
				: []),
			...(brief.flow === PlanFlow.Code && !found.git
				? [
						"its flow works in a plain directory without git, which a code task needs",
					]
				: []),
		];

		return { ok: problems.length === 0, problems };
	};
	const verdict = can(project.id);

	if (verdict.ok) {
		return;
	}

	const fits = deps.store
		.listProjects()
		.filter((item) => !item.archivedAt && can(item.id).ok)
		.map((item) => item.prefix);

	throw refuse(
		`project ${project.prefix} cannot take this brief: ${verdict.problems.join(" and ")}. ${
			fits.length > 0
				? `Projects that can: ${fits.join(", ")}. Choose one under "Create in".`
				: "No project can take it yet: apply flows-proposed/claude-sol.v8.flow.json to a project that has a repository."
		}`,
	);
};

// What the person approved is what is stored and created, not what the model proposed: the brief comes from the
// window (edited), is validated like the model's, and replaces the stored one.
export const approveSession = async (
	deps: IntakeDeps,
	id: string,
	input: unknown,
	approving: Set<string>,
	acceptRunbook = false,
	tracker?: string,
): Promise<{ key: string; size: BriefSize }> => {
	const row = deps.store.getIntakeSession(id);

	if (!row) {
		throw refuse(`interview ${id} not found`);
	}

	// The window can send the brief to another project than the interview ran in ("Create in").
	const session = {
		...sessionOf(row),
		...(tracker ? { projectId: tracker } : {}),
	};

	if (session.status !== IntakeStatus.Proposed) {
		throw refuse(
			`this interview is ${session.status}, not waiting for approval`,
		);
	}

	const checked = validateBrief(input);

	if (!checked.ok) {
		throw refuse(`invalid brief:\n- ${checked.errors.join("\n- ")}`);
	}

	if (approving.has(id)) {
		throw refuse("this brief is already being approved");
	}

	approving.add(id);

	try {
		const brief = checked.value;

		checkProject(deps, session.projectId, brief);
		checkRunbookFits(deps, session, brief, acceptRunbook);

		const key =
			brief.size === BriefSize.Goal
				? await approveGoal(deps, session, brief)
				: await approveTask(deps, session, brief);

		addToRunbook(deps, session, brief, acceptRunbook, key);

		deps.store.patchIntakeSession(
			id,
			{
				status: IntakeStatus.Approved,
				brief: JSON.stringify(brief),
				pending: null,
				taskKey: key,
			},
			[IntakeStatus.Proposed],
		);

		if (session.threadId) {
			await stopThread(deps, session.threadId);
		}

		await cleanup(deps, session);
		deps.changed();

		return { key, size: brief.size };
	} finally {
		approving.delete(id);
	}
};
