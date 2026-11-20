// What Gaffer does with the bb threads it starts (ADR 0072). `tidy`: service threads (AI review, evaluator,
// briefer, planner, investigator, triage analyst) start hidden, and a done or canceled task's threads are
// archived after a short grace. `keep`: every thread is visible and stays, as before.
// A file of its own: the settings form of the app imports it, and src/settings/schema.ts pulls in node:path.
export enum ThreadsMode {
	Tidy = "tidy",
	Keep = "keep",
}
