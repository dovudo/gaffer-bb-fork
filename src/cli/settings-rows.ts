import type { Settings } from "../settings/index.js";
import type { Project, Store } from "../store/index.js";

const presetText = (store: Store, name: string | null) => {
	if (name === null) {
		return "- (none set)";
	}

	return store.getPreset(name) ? name : `${name} (missing)`;
};

const repoText = (project: Project, repoPath: string | null) => {
	if (repoPath !== null) {
		return repoPath;
	}

	return project.bbProjectId
		? "- (uses linked bb project)"
		: "- (none: set --repo-path)";
};

// The `settings show` rows.
export const settingsRows = (
	store: Store,
	project: Project,
	configured: boolean,
	settings: Settings,
): [string, unknown][] => [
	["Project", `${project.prefix} — ${project.name}`],
	[
		"Configured",
		configured ? "yes" : "no (effects go to needs_human until settings set)",
	],
	["Base", settings.base],
	[
		"Verify",
		settings.verify.map(({ name, run }) => `${name}=${run}`).join(", ") ||
			"- (no checks)",
	],
	["Install", settings.install ?? "-"],
	["Max attempts", settings.maxAttempts],
	["Push attempts", settings.pushAttempts],
	["Worktree root", settings.worktreeRoot],
	["Machine", settings.machineId ?? "- (this machine)"],
	["Repo path", repoText(project, settings.repoPath)],
	["Preset", presetText(store, settings.presetName)],
	["Investigate model", settings.investigateModel],
	["Token budget", settings.tokenBudget ?? "- (no limit)"],
];
