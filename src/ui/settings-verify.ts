import type { VerifyCommand } from "./types-setup.js";

// One `name=run` line per command.
export const verifyText = (commands: VerifyCommand[]): string =>
	commands.map((command) => `${command.name}=${command.run}`).join("\n");

// Whitespace-only lines are skipped; other lines split at the first `=` and each side is trimmed. A line
// without `=`, or with a side empty after trimming, is an issue.
export const parseVerify = (
	text: string,
): { commands: VerifyCommand[] } | { issue: string } => {
	const commands: VerifyCommand[] = [];

	for (const line of text.split("\n")) {
		if (line.trim() === "") {
			continue;
		}

		const split = line.indexOf("=");
		const name = line.slice(0, split).trim();
		const run = line.slice(split + 1).trim();

		if (split < 0 || name === "" || run === "") {
			return { issue: `expected name=run, got "${line.trim()}"` };
		}

		commands.push({ name, run });
	}

	return { commands };
};

const roundTrips = (text: string) =>
	!text.includes("\n") && text === text.trim();

// A command cannot round-trip, so the field is read-only, when its name holds `=`, its name or run holds a
// newline, or its name or run differs from its trimmed form.
export const verifyLocked = (commands: VerifyCommand[]): boolean =>
	commands.some(
		(command) =>
			command.name.includes("=") ||
			!roundTrips(command.name) ||
			!roundTrips(command.run),
	);

// The verify part of a patch: null when the text is unchanged from `loaded` or the field is locked.
export const verifyEdit = (loaded: VerifyCommand[], text: string) =>
	text === verifyText(loaded) || verifyLocked(loaded)
		? null
		: parseVerify(text);
