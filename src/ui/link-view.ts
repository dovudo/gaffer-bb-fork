// The read-only link lines of the project settings form (ADR 0049): what the project is linked to, where it
// runs, and the command that changes the link.
export type LinkView = {
	bbProject: string;
	machine: string;
	command: string;
};

export const linkView = (project: {
	prefix: string;
	bbProjectId: string | null;
	// The settings' machine (a bb host id); null runs on this machine; undefined when the settings are unreadable.
	machineId: string | null | undefined;
}): LinkView => ({
	bbProject: project.bbProjectId ?? "not linked",
	machine:
		project.machineId === undefined
			? "unknown (the settings are invalid)"
			: (project.machineId ?? "this machine"),
	command: `bb gaffer-bb project link --project ${project.prefix} --bb-project <proj_id>`,
});
