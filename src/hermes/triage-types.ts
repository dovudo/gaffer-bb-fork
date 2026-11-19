// The Hermes half of one-click triage (ADR 0071), saved with the triage run.
export enum HermesPhase {
	Running = "running",
	Done = "done",
	// No Hermes plugin, or one without the review commands: the triage goes on without it.
	Skipped = "skipped",
	Failed = "failed",
}

export type HermesPart = {
	phase: HermesPhase;
	// Why it was skipped or failed, plain Russian.
	note: string | null;
	// Mirrored cards waiting for the owner and with Hermes at work; new tasks among them.
	waiting: number;
	working: number;
	created: number;
};

export const newHermesPart = (): HermesPart => ({
	phase: HermesPhase.Running,
	note: null,
	waiting: 0,
	working: 0,
	created: 0,
});
