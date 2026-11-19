import type { CliOutput } from "./cli.js";
import { type Failure, FailureKind } from "./types.js";

const MAX_MESSAGE = 400;

export const MISSING_PLUGIN = "Плагин Hermes не установлен или выключен.";
export const NO_BB =
	"Gaffer не нашёл команду bb, чтобы позвать Hermes. Проверьте установку bb.";
export const OLD_PLUGIN =
	"Плагин Hermes старой версии: в нём нет команды review. Обновите плагин Hermes.";
export const STILL_RUNNING = "Hermes ещё разбирает, ответ будет позже.";
export const BROKEN = "Hermes ответил непонятно для Gaffer";
export const TOO_LONG = "Hermes не ответил за отведённое время.";
// The exit code realHermesCli reports for a call it stopped at its time limit.
export const STOPPED = 124;

const clip = (text: string) =>
	text.length > MAX_MESSAGE ? `${text.slice(0, MAX_MESSAGE - 1)}…` : text;

// What a failed call means for the owner, in plain Russian. Hermes' own refusals are Russian already and
// are passed on as they are.
export const failureOf = (output: CliOutput): Failure => {
	const text = `${output.stderr}\n${output.stdout}`;

	if (/unknown command '?hermes'?/i.test(text)) {
		return { kind: FailureKind.Missing, message: MISSING_PLUGIN };
	}

	if (output.exitCode === 127 || /ENOENT/.test(text)) {
		return { kind: FailureKind.Missing, message: NO_BB };
	}

	if (/^\s*Usage:/.test(output.stderr) || /^\s*Usage:/.test(output.stdout)) {
		return { kind: FailureKind.Old, message: OLD_PLUGIN };
	}

	if (output.exitCode === 2) {
		return { kind: FailureKind.Timeout, message: STILL_RUNNING };
	}

	if (output.exitCode === STOPPED) {
		return { kind: FailureKind.Refused, message: TOO_LONG };
	}

	const said = output.stderr.trim() || output.stdout.trim();

	return {
		kind: FailureKind.Refused,
		message: said
			? clip(`Hermes: ${said}`)
			: `Hermes не ответил (код ${output.exitCode}).`,
	};
};

export const broken = (detail: string): Failure => ({
	kind: FailureKind.Broken,
	message: clip(`${BROKEN}: ${detail}`),
});
