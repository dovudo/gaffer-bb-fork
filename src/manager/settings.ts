// The plugin setting of the manager's working directory (ADR 0081); empty uses the checkout the plugin was installed from.
export const MANAGER_SETTINGS = {
	managerWorkdir: {
		type: "string",
		label: "Gaffer: manager working directory",
		description:
			"The directory the Gaffer manager session works in (the plugin's source checkout). Empty: the directory the plugin was installed from.",
		default: "",
	},
} as const;
