// Browser-safe: no runtime imports. The engine's and the project machines' health as the board strip and
// `bb gaffer-bb status` read it (ADR 0076).

export enum CoreState {
	Ready = "ready",
	Starting = "starting",
	Failed = "failed",
	Stopped = "stopped",
}

// One lost host call: when, and the first line of its error.
export type LinkError = { at: number; text: string };

export type MachineHealth = {
	machine: string;
	machineName: string | null;
	// Projects that run on this machine, by prefix.
	projects: string[];
	// Tasks parked on a lost connection that Gaffer still retries by itself, and since when the first waits.
	waiting: number;
	since: number | null;
	// Lost host calls in the last hour, and the newest few.
	drops: number;
	errors: LinkError[];
};

export type EngineHealthView = {
	core: {
		state: CoreState;
		message: string | null;
		attempt: number | null;
		nextAt: number | null;
	};
	machines: MachineHealth[];
};
