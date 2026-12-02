// The plugin setting of Sync boards (ADR 0073). The key is not a setting: it stays in
// ~/.config/gaffer-bb/sync.env on the bb server's machine.
export const SYNC_SETTINGS = {
	syncLinearProjects: {
		type: "string",
		label: "Sync boards: Linear team → Gaffer project",
		description:
			"TEAM=PREFIX pairs, one per line (e.g. ENG=SVC). A team without a pair goes to the project whose prefix is the team key; with neither, accepting a suggestion asks for the project.",
		experimental_multiline: true,
		default: "",
	},
} as const;
