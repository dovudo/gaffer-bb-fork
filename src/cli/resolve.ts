import type { PluginCliContext } from "@get-bb/plugin-sdk";
import type { Project, Store, Task } from "../store/index.js";
import { fail } from "./errors.js";

export const resolveTask = (store: Store, address: string): Task =>
	store.getTaskByKey(address) ??
	store.getTaskById(address) ??
	fail(
		`task not found: ${address}`,
		"task_not_found",
		"run `bb gaffer-bb list`",
	);

export const resolveProject = (store: Store, address: string): Project =>
	store.getProjectByPrefix(address) ??
	store.getProject(address) ??
	fail(
		`project not found: ${address}`,
		"project_not_found",
		"run `bb gaffer-bb project list`",
	);

// --project, else the project linked to the invoking bb project, else the only one.
export const pickProject = (
	store: Store,
	address: string | undefined,
	ctx: PluginCliContext,
): Project => {
	if (address !== undefined) {
		return resolveProject(store, address);
	}

	const all = store.listProjects();
	const linked = all.find((item) => item.bbProjectId === ctx.projectId);
	const picked = linked ?? (all.length === 1 ? all[0] : undefined);

	return (
		picked ??
		fail(
			"missing --project",
			"missing_required",
			"pass --project <prefix>; run `bb gaffer-bb project list`",
		)
	);
};
