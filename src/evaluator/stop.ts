// The three ways the loop stops a task for a person after a round that sends the builder back (ADR 0052).
export enum StopCause {
	Drift = "drift",
	Stalled = "stalled",
	Rounds = "rounds",
}

export type Counters = {
	stalled: number;
	majorDrift: number;
	round: number;
	maxRounds: number | undefined;
};

// Same order as the route: drift, then stall, then rounds.
export const stopOf = (counters: Counters): StopCause | null => {
	if (counters.majorDrift >= 2) {
		return StopCause.Drift;
	}

	if (counters.stalled >= 2) {
		return StopCause.Stalled;
	}

	return counters.maxRounds !== undefined &&
		counters.round >= counters.maxRounds
		? StopCause.Rounds
		: null;
};
