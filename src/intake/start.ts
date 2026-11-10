import type { ModelChoice } from "../import/index.js";
import { pickModel } from "../import/index.js";
import type { Preset } from "../store/index.js";
import type { IntakeDeps } from "./deps.js";
import { fail, messageOf, stopThread } from "./finish.js";
import { intakePrompt } from "./prompt.js";
import { sessionOf } from "./session.js";
import { INTAKE_ROLE, IntakeStatus } from "./types.js";
import {
	prepareWorkspace,
	removeWorkspace,
	workspaceFor,
} from "./workspace.js";

// The interviewer as a preset: the picked model, strong reasoning, on the project's machine.
export const intakePreset = (
	choice: ModelChoice,
	machineId: string | null,
): Preset => ({
	id: INTAKE_ROLE,
	name: INTAKE_ROLE,
	providerId: choice.provider,
	modelId: choice.model,
	reasoningLevel: "high",
	permissionMode: "auto",
	environmentKind: "unmanaged",
	baseBranch: null,
	machineId,
	instructions: "",
});

const TITLE_CHARS = 60;

// Starts the interview thread of a session that was just created: model, working directory, thread. Any
// failure ends the session as failed with the reason, and the person can retry or skip the interview.
export const runStart = async (deps: IntakeDeps, id: string): Promise<void> => {
	const row = deps.store.getIntakeSession(id);

	if (!row) {
		return;
	}

	const session = sessionOf(row);
	const signal = new AbortController().signal;

	try {
		const project = deps.store.getProject(session.projectId);

		if (!project?.bbProjectId) {
			throw new Error(
				`project ${project?.name ?? session.projectId} is not linked to a bb project`,
			);
		}

		if (!deps.store.settingsConfigured(project.id)) {
			throw new Error(
				`settings of project ${project.prefix} are not set: open Settings first`,
			);
		}

		const settings = deps.store.getSettings(project.id);
		const picked = await pickModel(await deps.models(), deps.threads.catalog);

		if (!picked.ok) {
			throw new Error(`interviewer unavailable: ${picked.error}`);
		}

		const repoPath =
			(await deps.sourcePath(project.bbProjectId, signal)) ?? settings.repoPath;
		const workspace = workspaceFor(id, settings, repoPath);
		const git = deps.gitFor(project.id);
		const recorded = deps.store.patchIntakeSession(
			id,
			{ workspace: JSON.stringify(workspace) },
			[IntakeStatus.Interviewing],
		);

		if (!recorded) {
			return;
		}

		await prepareWorkspace(git, workspace, { settings, repoPath }, signal);

		const hostId = await deps.threads.resolveHostId(settings.machineId);

		if (!hostId) {
			throw new Error("no connected host to run the interview on");
		}

		const title = `Gaffer · interview: ${session.text.slice(0, TITLE_CHARS).replace(/\s+/g, " ")}`;
		const threadId = await deps.threads.spawn({
			projectId: project.bbProjectId,
			preset: intakePreset(picked.choice, settings.machineId),
			title,
			prompt: intakePrompt({
				projectName: project.name,
				text: session.text,
				directory: workspace.directory,
				clone: workspace.clone,
				runbook: settings.runbook,
			}),
			worktreePath: workspace.directory,
			hostId,
			metadata: { gafferRole: INTAKE_ROLE, gafferIntake: id },
		});
		const kept = deps.store.patchIntakeSession(
			id,
			{
				threadId,
				model: `${picked.choice.provider}/${picked.choice.model}`,
			},
			[IntakeStatus.Interviewing],
		);

		if (!kept) {
			// Discarded while it started: nobody wants this thread or its copy.
			await stopThread(deps, threadId);
			await deps.removeThread(threadId).catch(() => undefined);
			await removeWorkspace(git, workspace, signal).catch(() => undefined);

			return;
		}

		deps.changed();
	} catch (error) {
		await fail(deps, id, messageOf(error));
	}
};
