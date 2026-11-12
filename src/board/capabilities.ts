import { DECOMPOSE } from "../engine/goal.js";
import { stageOf } from "../versions/index.js";
import type { BoardPorts } from "./types.js";

// What a project's newest flow can do, read from the spec and not from a flow name: `planning` is the backlog
// action that sends a goal to the planner, `git` is a claim effect (a branch and a worktree). A project without a
// readable flow reports nothing, so no capability is promised.
export type Capabilities = { planning: boolean; git: boolean };

export const projectCapabilities = (
	ports: Pick<BoardPorts, "store" | "engine">,
	projectId: string,
): Capabilities | undefined => {
	const engine = ports.engine();

	if (!engine) {
		return undefined;
	}

	const latest = ports.store.latestFlowVersion(projectId);
	const read = engine.versions.pinned.ofVersion(latest ? latest.id : null);

	if (!read.ok) {
		return undefined;
	}

	return {
		planning: Boolean(
			stageOf(read.spec, "backlog")?.actions.includes(DECOMPOSE),
		),
		git: Object.values(read.spec.effects).some(
			(effect) => effect.block === "claim",
		),
	};
};
