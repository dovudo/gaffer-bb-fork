// A stored version for flowVersions and `flow history --json`; spec: JSON or null; issue: readVersion's.
export type VersionEntry = {
	id: number;
	version: number;
	spec: unknown;
	issue: string | null;
	createdAt: string;
};
