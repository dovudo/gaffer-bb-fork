// The hints and the command texts of the flow commands are defined only here; README, SKILL and
// ADRs 0030–0032 quote them. `given` is the command's own --project value: a hint repeats it, so its
// commands name the same project.
const flowCommand = (command: string, given: string | undefined): string =>
	`bb gaffer-bb flow ${command}${given === undefined ? "" : ` --project ${given}`}`;

export const showHint = (given: string | undefined): string =>
	`run \`${flowCommand("history", given)}\`; roll back with \`${flowCommand("rollback <older VERSION> --base <the active VERSION from flow history>", given)}\`, then run \`${flowCommand("show --json", given)}\` again`;

export const VALIDATE_HINT = "fix each `path: message` and validate again";

export const flowHint = (given: string | undefined): string =>
	`run \`${flowCommand("show --json", given)}\` once, redo the edit on its spec and pass its version as --base (null → builtin)`;

export const versionHint = (given: string | undefined): string =>
	`a version number from \`${flowCommand("history", given)}\`, or builtin`;

export const rollbackBaseHint = (given: string | undefined): string =>
	`pass the active VERSION from \`${flowCommand("history", given)}\` as --base`;

export const rollbackHint = (given: string | undefined): string =>
	`pick another version from \`${flowCommand("history", given)}\``;

export const migrateCommand = (prefix: string): string =>
	flowCommand("migrate", prefix);

// Ends a drain headline of apply and rollback.
export const drainNote = (prefix: string): string =>
	`existing tasks stay on their version. To move them: ${migrateCommand(prefix)}`;

// Follows a migrate that left draining tasks.
export const migrateAgain = (prefix: string): string =>
	`run \`${migrateCommand(prefix)}\` again once draining tasks settle`;
