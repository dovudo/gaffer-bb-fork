import type { SpawnInput } from "../threads/index.js";
import { draftPrompt } from "./draft-prompt.js";
import { localTarget } from "./draft-target.js";
import type { SetupPorts } from "./types.js";

const SOURCE_TIMEOUT_MS = 10_000;

// localTarget, then the source path (AbortSignal.timeout(10_000)) else settings.repoPath, then the
// preset's host; a missing path or host gives its reason (ADR 0027). A rejecting sourcePath (bb
// unreachable, timeout) counts as no source path; a rejecting resolveHostId rejects.
export const draftSpawn = async (
	ports: SetupPorts,
	trackerId: string,
	description: string,
): Promise<{ input: SpawnInput } | { reason: string }> => {
	const target = localTarget(ports.store, trackerId);

	if ("reason" in target) {
		return target;
	}

	const { prefix, settings, preset, bbProjectId } = target;
	const source = await ports
		.sourcePath(bbProjectId, AbortSignal.timeout(SOURCE_TIMEOUT_MS))
		.catch(() => null);
	const path = source ?? settings.repoPath;

	if (!path) {
		return {
			reason: "the bb project has no source path and repoPath is not set",
		};
	}

	// A project on another machine drafts there, where its source path is.
	const hostId =
		settings.machineId ?? (await ports.threads.resolveHostId(preset.machineId));

	if (!hostId) {
		return { reason: "no connected host to run the agent on" };
	}

	return {
		input: {
			projectId: bbProjectId,
			preset,
			title: `${prefix} · describe flow`,
			prompt: draftPrompt(description, path),
			worktreePath: path,
			hostId,
		},
	};
};
