import type { Engine } from "../engine/index.js";
import { applyFlowVersion } from "../engine/index.js";
import { createProject } from "../project-manage/index.js";
import { parseFlowSpec } from "../spec/index.js";
import type { Project, Store } from "../store/index.js";
import { ApplyMode } from "../versions/index.js";
import { HERMES_FLOW, HERMES_FLOW_NAME } from "./flow.js";

export const HERMES_PREFIX = "HRM";
export const HERMES_PROJECT = "Hermes";
export const HERMES_LABEL = "hermes";

const json = (text: string): unknown => {
	try {
		return JSON.parse(text);
	} catch {
		return undefined;
	}
};

export const runsHermesFlow = (
	store: Pick<Store, "latestFlowVersion">,
	projectId: string,
) => {
	const latest = store.latestFlowVersion(projectId);
	const parsed = latest ? parseFlowSpec(json(latest.spec)) : null;

	return parsed !== null && "spec" in parsed
		? parsed.spec.name === HERMES_FLOW_NAME
		: false;
};

// The "Hermes" project (prefix HRM) on its own flow, made on first use (ADR 0071).
export const hermesProject = async (
	store: Store,
	engine: Engine,
): Promise<Project> => {
	const found = store.getProjectByPrefix(HERMES_PREFIX);
	const created = found
		? null
		: createProject(
				{ store },
				{ name: HERMES_PROJECT, prefix: HERMES_PREFIX, bbProjectId: null },
			);

	if (created && !created.ok) {
		throw new Error(`Gaffer: the Hermes project: ${created.message}`);
	}

	const project = found ?? created?.project;

	if (!project) {
		throw new Error("Gaffer: the Hermes project could not be made");
	}

	if (!runsHermesFlow(store, project.id)) {
		const applied = await applyFlowVersion(
			engine,
			project.id,
			HERMES_FLOW,
			ApplyMode.Drain,
		);

		if (!applied.ok) {
			throw new Error(
				`Gaffer: the Hermes flow was refused: ${applied.issues.join("; ")}`,
			);
		}
	}

	return project;
};
