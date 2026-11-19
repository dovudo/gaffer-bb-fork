// How a project stands with bb (ADR 0058). Browser-safe: no imports.
export enum HealthState {
	Ok = "ok",
	// The linked bb project is gone (a clear 404), or the project is not linked at all.
	BbMissing = "bb_missing",
	// The project runs on a machine where its bb project has no source.
	NoSourceOnMachine = "no_source_on_machine",
	// bb could not be asked (outage, timeout): never read as missing.
	Unknown = "unknown",
	// The project holds mirrored Hermes cards (ADR 0071): it needs no bb project.
	Hermes = "hermes",
}

export type Health = { state: HealthState; detail: string | null };
