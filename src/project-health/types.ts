export type HealthProject = {
	id: string;
	prefix: string;
	bbProjectId: string | null;
};

export type HealthDeps = {
	// The host ids of the sources of a bb project; throws when bb cannot read it (src/server/source-path.ts).
	sourceHosts: (bbProjectId: string, signal: AbortSignal) => Promise<string[]>;
	// The project's machine (settings.machineId); null is this machine.
	machineOf: (projectId: string) => string | null;
	// The project runs the hermes flow (ADR 0071); absent reads as no.
	hermes?: (projectId: string) => boolean;
	now: () => number;
	timeoutMs?: number;
	ttlMs?: number;
};
