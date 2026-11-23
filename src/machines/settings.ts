export const DEFAULT_MACHINE_WAIT_HOURS = 2;

const HOUR = 60 * 60_000;

// The plugin setting of how long a task waits for its project's machine after a lost link before it is handed to
// a person (ADR 0087): Settings → Installed plugins → Gaffer, or bb plugin config gaffer-bb set machineWaitHours 4.
export const MACHINE_SETTINGS = {
	machineWaitHours: {
		type: "number",
		label: "Gaffer: hours a task waits for its machine",
		description:
			"When the link to a project's machine drops, its tasks wait and go on by themselves once it is back. After this many hours without the machine a task comes to you, once.",
		default: DEFAULT_MACHINE_WAIT_HOURS,
	},
	detachedChecks: {
		type: "boolean",
		label: "Gaffer: run checks detached on the machine",
		description:
			"Checks and installs run on the project's machine in the background and Gaffer polls them, so a dropped link or a restart does not start them over. Off runs each as one long call, as before.",
		default: true,
	},
} as const;

// An unreadable value (not a number from 0.25 to 48) falls back to the default.
export const machineWaitLimitMs = (values: {
	machineWaitHours?: number | null;
}) => {
	const hours = values.machineWaitHours;

	return (
		(typeof hours === "number" && hours >= 0.25 && hours <= 48
			? hours
			: DEFAULT_MACHINE_WAIT_HOURS) * HOUR
	);
};
