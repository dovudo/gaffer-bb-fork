// Whether Gaffer watches the project's running tasks for ones that hang (ADR 0086). `on`: a task in a machine
// stage with no sign of life for a while gets one nudge, and is parked for a person if it is still stuck after
// it. `off`: nothing is watched.
// A file of its own: the settings form of the app imports it, and src/settings/schema.ts pulls in node:path.
export enum WatchdogMode {
	On = "on",
	Off = "off",
}
