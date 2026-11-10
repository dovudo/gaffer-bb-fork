// When a finished task waits for a person (ADR 0056): `always` is every task, `gated` only one with a gate.
// A file of its own: the settings form of the app imports it, and src/settings/schema.ts pulls in node:path.
export enum HumanCheck {
	Always = "always",
	Gated = "gated",
}
